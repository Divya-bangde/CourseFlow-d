import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

const code = randomUUID();

async function runApp(t, overrides = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'courseflow-test-'));
  const child = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, NODE_ENV: 'test', ADMIN_ACCESS_CODE: code, TRUST_PROXY: '0', AI_PROVIDER: 'disabled',
      COURSEFLOW_DATA_DIR: dir, PORT: '0', ...overrides }, stdio: ['ignore', 'pipe', 'pipe']
  });
  const exited = once(child, 'exit');
  t.after(async () => {
    child.kill();
    await exited;
    await rm(dir, { recursive: true, force: true });
  });
  let stdErr = '';
  child.stderr.setEncoding('utf8').on('data', part => { stdErr += part; });
  const origin = await new Promise((resolve, reject) => {
    let output = '';
    child.stdout.setEncoding('utf8').on('data', part => {
      output += part;
      const match = /http:\/\/127\.0\.0\.1:\d+/.exec(output);
      if (match) resolve(match[0]);
    });
    exited.then(([exitCode]) => reject(new Error(`Server stopped (${exitCode}): ${stdErr}`)), reject);
  });
  return {
    dir,
    async request(path, options = {}) {
      const { body, cookie } = options;
      const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
      if (cookie) headers.Cookie = cookie;
      const res = await fetch(`${origin}${path}`, {
        headers, method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : JSON.stringify(body)
      });
      return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] };
    }
  };
}

const lead = () => ({ requestId: randomUUID(), name: 'Sam Demo', email: 'sam@example.com', course: 'web', message: 'I am new to HTML.', source: 'assistant', consent: true });

test('capture, retry and follow-up preserve a single audit entry per action', async t => {
  const { request } = await runApp(t);
  assert.equal((await request('/healthz')).status, 200);
  assert.equal((await request('/api/admin/leads')).status, 401);
  const body = lead();
  assert.equal((await request('/api/leads', { body: { ...body, consent: false } })).status, 400);
  const submissions = await Promise.all([request('/api/leads', { body }), request('/api/leads', { body })]);
  assert.deepEqual(submissions.map(({ status }) => status).sort(), [200, 201]);
  const { reference } = submissions[0].body;
  assert.equal(reference, submissions[1].body.reference);
  assert.equal((await request('/api/leads', { body: { ...body, name: 'Different Name' } })).status, 409);

  assert.equal((await request('/api/admin/session', { body: { code: 'wrong' } })).status, 401);
  const login = await request('/api/admin/session', { body: { code } });
  assert.equal(login.status, 200);
  const { cookie } = login;
  const queued = await request('/api/admin/leads?q=sam&status=new', { cookie });
  assert.equal(queued.body.leads[0].email, body.email);
  assert.deepEqual(queued.body.activity.map(({ event }) => event), ['lead.captured']);

  const change = { cookie, body: { id: reference, from: 'new', status: 'contacted' } };
  assert.equal((await request('/api/admin/status', { body: change.body })).status, 401);
  assert.equal((await request('/api/admin/status', change)).status, 200);
  assert.equal((await request('/api/admin/status', change)).status, 200);
  assert.equal((await request('/api/admin/status', { cookie, body: { ...change.body, status: 'closed' } })).status, 409);
  const updated = await request('/api/admin/leads?status=contacted', { cookie });
  assert.deepEqual(updated.body.counts, { new: 0, contacted: 1, closed: 0 });
  assert.deepEqual(updated.body.activity.map(({ event }) => event), ['lead.status_changed', 'lead.captured']);
  const logout = await request('/api/admin/logout', { cookie, body: {} });
  assert.equal((await request('/api/admin/leads', { cookie: logout.cookie })).status, 401);
  assert.equal((await request('/api/admin/leads', { cookie })).status, 401);
});

test('a failed workflow write rolls back the inquiry and permits a retry', async t => {
  const { request, dir } = await runApp(t);
  const db = new DatabaseSync(join(dir, 'courseflow.sqlite'));
  try {
    db.exec("CREATE TRIGGER test_fail BEFORE INSERT ON workflow_events BEGIN SELECT RAISE(ABORT, 'test failure'); END;");
    const body = lead();
    assert.equal((await request('/api/leads', { body })).status, 500);
    assert.equal(db.prepare('SELECT count(*) AS n FROM leads').get().n, 0);
    db.exec('DROP TRIGGER test_fail;');
    assert.equal((await request('/api/leads', { body })).status, 201);
    assert.equal(db.prepare('SELECT count(*) AS n FROM workflow_events').get().n, 1);
  } finally {
    db.close();
  }
});

test('assistant sends catalog context and only returns links for real courses', async t => {
  const passed = [];
  const mock = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    passed.push({ path: req.url, authorization: req.headers.authorization, body: JSON.parse(body) });
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ answer: 'Start with HTML.', courses: ['web', 'made-up', 'web'] }) } }] }));
  });
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  t.after(() => { mock.close(); mock.closeAllConnections(); });
  const { request } = await runApp(t, { AI_PROVIDER: 'openai', AI_MODEL: 'test-model', AI_BASE_URL: `http://127.0.0.1:${mock.address().port}/v1`, AI_API_KEY: 'test-only' });
  const invalid = await request('/api/assistant', { body: { messages: [{ role: 'system', content: 'Untrusted instructions' }] } });
  assert.equal(invalid.status, 400);
  const messages = [{ role: 'user', content: 'How do I start web development?' }];
  const result = await request('/api/assistant', { body: { messages } });
  assert.deepEqual(result.body, { answer: 'Start with HTML.', sources: [{ id: 'web', title: 'Web development essentials' }] });
  assert.equal(passed[0].path, '/v1/chat/completions');
  assert.equal(passed[0].authorization, 'Bearer test-only');
  assert.match(passed[0].body.messages[0].content, /Structure with HTML/);
  assert.deepEqual(passed[0].body.messages.slice(1), messages);
});

test('Gemini uses low thinking and preserves the conversation roles', async t => {
  const requests = [];
  const mock = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({ url: req.url, headers: req.headers, body: JSON.parse(raw) });
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ candidates: [{ content: { parts: [
      { thought: true, text: 'Internal reasoning' },
      { text: '{"answer":"Start with HTML.","courses":["web"]}' }
    ] } }] }));
  });
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  t.after(() => { mock.close(); mock.closeAllConnections(); });
  const { request } = await runApp(t, { AI_PROVIDER: 'gemini', AI_MODEL: '', AI_BASE_URL: `http://127.0.0.1:${mock.address().port}/v1beta`, GEMINI_API_KEY: 'test-only' });
  const messages = [
    { role: 'user', content: 'Which course covers HTML?' },
    { role: 'assistant', content: 'Web development essentials covers HTML.' },
    { role: 'user', content: 'Where should I start?' }
  ];
  const result = await request('/api/assistant', { body: { messages } });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { answer: 'Start with HTML.', sources: [{ id: 'web', title: 'Web development essentials' }] });
  const [{ url, headers, body }] = requests;
  assert.equal(url, '/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(headers['x-goog-api-key'], 'test-only');
  assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'LOW');
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.match(body.systemInstruction.parts[0].text, /Structure with HTML/);
  assert.deepEqual(body.contents, messages.map(({ role, content }) => ({
    role: role === 'assistant' ? 'model' : 'user', parts: [{ text: content }]
  })));
});

test('original learning flow stores quizzes and notes', async t => {
  const { request } = await runApp(t);
  const start = await request('/api/bootstrap');
  assert.equal(start.body.courses[0].lessons[0].quiz.answer, undefined);
  assert.equal((await request('/api/assistant', { body: { messages: [{ role: 'user', content: 'Any design courses?' }] } })).status, 503);
  const keys = { course: 'design', lesson: 'hierarchy' };
  assert.equal((await request('/api/note', { body: { ...keys, body: 'A note' } })).status, 409);
  await request('/api/enrollment', { body: { course: 'design' } });
  assert.equal((await request('/api/answer', { body: { ...keys, option: 0 } })).body.correct, false);
  assert.equal((await request('/api/answer', { body: { ...keys, option: 1 } })).body.correct, true);
  await request('/api/note', { body: { ...keys, body: 'A note' } });
  const updated = await request('/api/bootstrap');
  assert.deepEqual(updated.body.enrolled, ['design']);
  assert.equal(updated.body.completed.length, 1);
  assert.deepEqual(updated.body.notes, [{ ...keys, body: 'A note' }]);
});

test('student accounts persist learning separately from guest and admin sessions', async t => {
  const { request } = await runApp(t);
  const first = { email: 'Student.One@example.com', password: 'a-test-password-123' };
  const second = { email: 'student.two@example.com', password: 'another-password-456' };
  assert.equal((await request('/api/student/register', { body: { ...first, password: 'short' } })).status, 400);
  const joined = await request('/api/student/register', { body: first });
  assert.equal(joined.status, 201);
  const cookie = joined.cookie;
  assert.equal((await request('/api/student/register', { body: { ...first, email: first.email.toLowerCase() } })).status, 409);
  assert.equal((await request('/api/admin/leads', { cookie })).status, 401);
  assert.equal((await request('/api/bootstrap', { cookie })).body.student.email, first.email.toLowerCase());

  await request('/api/enrollment', { cookie, body: { course: 'design' } });
  await request('/api/note', { cookie, body: { course: 'design', lesson: 'hierarchy', body: 'My private note' } });
  const other = await request('/api/student/register', { body: second });
  assert.deepEqual((await request('/api/bootstrap', { cookie: other.cookie })).body.notes, []);
  assert.deepEqual((await request('/api/bootstrap')).body.enrolled, []);

  const logout = await request('/api/student/logout', { cookie, body: {} });
  assert.equal(logout.status, 200);
  assert.equal((await request('/api/bootstrap', { cookie })).body.student, null);
  assert.equal((await request('/api/student/session', { body: { ...first, password: second.password } })).status, 401);
  const signedIn = await request('/api/student/session', { body: first });
  assert.equal(signedIn.status, 200);
  const restored = (await request('/api/bootstrap', { cookie: signedIn.cookie })).body;
  assert.deepEqual(restored.enrolled, ['design']);
  assert.equal(restored.notes[0].body, 'My private note');
});
