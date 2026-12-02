import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createAdmissions, learnerId } from './admissions.js';
import { createAssistant } from './assistant.js';
import { courses } from './courses.js';

const production = process.env.NODE_ENV === 'production';
if (production && (process.env.ADMIN_ACCESS_CODE || '').length < 16) {
  throw new Error('Set an ADMIN_ACCESS_CODE of at least 16 characters before production deployment.');
}
const assistant = createAssistant(process.env);
const dataDirectory = resolve(process.env.COURSEFLOW_DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || 'data');
await mkdir(dataDirectory, { recursive: true });
const db = new DatabaseSync(resolve(dataDirectory, 'courseflow.sqlite'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
db.exec(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
if (!db.prepare('PRAGMA user_version').get().user_version) {
  const legacy = ['enrollment', 'bookmark', 'completion', 'note'];
  const exists = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = ?");
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of legacy) {
      if (exists.get(table)) db.exec(`INSERT OR IGNORE INTO learner_${table} SELECT 'local', * FROM ${table}`);
    }
    db.exec('PRAGMA user_version = 1; COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const publicCourses = courses.map(course => ({
  ...course,
  lessons: course.lessons.map(lesson => ({
    ...lesson,
    quiz: { question: lesson.quiz.question, options: lesson.quiz.options }
  }))
}));

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/favicon.png', ['favicon.png', 'image/png']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/admissions.js', ['admissions.js', 'text/javascript']]
]);

function state(learner) {
  return {
    enrolled: db.prepare('SELECT course FROM learner_enrollment WHERE learner = ? ORDER BY enrolled_at DESC, course').all(learner).map(row => row.course),
    saved: db.prepare('SELECT course FROM learner_bookmark WHERE learner = ? ORDER BY course').all(learner).map(row => row.course),
    completed: db.prepare('SELECT course, lesson, completed_at AS date FROM learner_completion WHERE learner = ? ORDER BY completed_at DESC').all(learner),
    notes: db.prepare('SELECT course, lesson, body FROM learner_note WHERE learner = ?').all(learner)
  };
}

const admissions = createAdmissions({ db, assistant, env: process.env, send });

function send(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= 16384) chunks.push(chunk);
  }
  if (size > 16384) return null;
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function handle(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'");
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  if (pathname === '/healthz' && req.method === 'GET') {
    db.prepare('SELECT 1').get();
    return send(res, 200, { status: 'ok' });
  }
  const asset = assets.get(pathname);
  if (asset && req.method === 'GET') {
    const [file, mime] = asset;
    const body = await readFile(new URL(`./public/${file}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime.startsWith('text/') ? `${mime}; charset=utf-8` : mime, 'Cache-Control': 'no-cache' });
    return res.end(body);
  }
  if (pathname === '/api/bootstrap' && req.method === 'GET') {
    return send(res, 200, { courses: publicCourses, ...state(learnerId(req, res, production)) });
  }

  const business = /^\/api\/(assistant|leads|admin\/(session|logout|leads|status))$/.test(pathname);
  if (business && req.method === 'GET' && pathname === '/api/admin/leads') return admissions(req, res, url);
  const route = /^\/api\/(enrollment|bookmark|answer|note)$/.exec(pathname);
  if ((!route && !business) || req.method !== 'POST') return send(res, 404, { error: 'Page not found.' });
  if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'Open CourseFlow directly to submit this request.' });
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    return send(res, 415, { error: 'Send JSON for this request.' });
  }
  const input = await readJson(req);
  if (!input) return send(res, 400, { error: 'Invalid request.' });
  if (business) return admissions(req, res, url, input);
  const learner = learnerId(req, res, production);
  const course = courses.find(item => item.id === input.course);
  if (!course) return send(res, 404, { error: 'Course not found.' });

  switch (route[1]) {
    case 'enrollment':
      db.prepare('INSERT OR IGNORE INTO learner_enrollment VALUES (?, ?, ?)').run(learner, course.id, new Date().toISOString());
      return send(res, 200, state(learner));
    case 'bookmark':
      if (typeof input.saved !== 'boolean') return send(res, 400, { error: 'Invalid bookmark status.' });
      if (input.saved) db.prepare('INSERT OR IGNORE INTO learner_bookmark VALUES (?, ?)').run(learner, course.id);
      else db.prepare('DELETE FROM learner_bookmark WHERE learner = ? AND course = ?').run(learner, course.id);
      return send(res, 200, state(learner));
    default:
      break;
  }

  const lesson = course.lessons.find(item => item.id === input.lesson);
  if (!lesson) return send(res, 404, { error: 'Lesson not found.' });
  if (!db.prepare('SELECT 1 FROM learner_enrollment WHERE learner = ? AND course = ?').get(learner, course.id)) {
    return send(res, 409, { error: 'Enroll in this course to save lesson work.' });
  }
  if (route[1] === 'note') {
    if (typeof input.body !== 'string' || input.body.length > 4000) {
      return send(res, 400, { error: 'Notes must be 4,000 characters or fewer.' });
    }
    if (input.body.trim()) {
      db.prepare(`INSERT INTO learner_note VALUES (?, ?, ?, ?) ON CONFLICT(learner, course, lesson) DO UPDATE SET body = excluded.body`)
        .run(learner, course.id, lesson.id, input.body);
    } else {
      db.prepare('DELETE FROM learner_note WHERE learner = ? AND course = ? AND lesson = ?').run(learner, course.id, lesson.id);
    }
    return send(res, 200, state(learner));
  }

  if (!Number.isInteger(input.option) || input.option < 0 || input.option >= lesson.quiz.options.length) {
    return send(res, 400, { error: 'Choose an answer first.' });
  }
  const correct = input.option === lesson.quiz.answer;
  if (!correct) return send(res, 200, { correct, feedback: 'That answer is incorrect. Review the lesson and try again.' });
  db.prepare('INSERT OR IGNORE INTO learner_completion VALUES (?, ?, ?, ?)').run(learner, course.id, lesson.id, new Date().toISOString());
  return send(res, 200, { ...state(learner), correct, feedback: lesson.quiz.explanation });
}

const port = Number(process.env.PORT || 4173);
const host = process.env.COURSEFLOW_HOST || (production ? '0.0.0.0' : '127.0.0.1');
const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, (req, res) => {
  handle(req, res).catch(error => {
    console.error(error);
    if (res.headersSent) res.end();
    else send(res, 500, { error: 'Something went wrong. Please try again.' });
  });
});
server.listen(port, host, () => console.log(`CourseFlow is running at http://${host}:${server.address().port}`));
