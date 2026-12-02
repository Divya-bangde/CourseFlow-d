import { courses } from './courses.js';

const statuses = ['new', 'contacted', 'closed'];
const transitions = { new: ['contacted', 'closed'], contacted: ['new', 'closed'], closed: ['new'] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hour = 60 * 60;

export function cookie(req, key) {
  return req.headers.get('cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(`${key}=`))?.slice(key.length + 1);
}

export function setCookie(res, key, value, maxAge, secure) {
  const next = `${key}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  res.append('Set-Cookie', next);
}

export function learnerId(req, res, secure) {
  const current = cookie(req, 'cf_learner');
  if (current && uuid.test(current)) return current;
  const learner = secure ? crypto.randomUUID() : 'local';
  if (secure) setCookie(res, 'cf_learner', learner, 180 * 24 * hour, true);
  return learner;
}

async function hash(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function matchesCode(actual, expected) {
  const [left, right] = await Promise.all([hash(actual), hash(expected)]);
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}
const text = value => typeof value === 'string' ? value.trim() : '';

export function createAdmissions({ db, assistant, env, send }) {
  const secure = env.NODE_ENV === 'production';
  const accessCode = env.ADMIN_ACCESS_CODE || '';
  const lease = 4 * hour;
  const adminCookie = secure ? '__Host-cf_admin' : 'cf_admin';

  async function authorized(req) {
    const token = cookie(req, adminCookie) || '';
    return /^[0-9a-f]{64}$/.test(token) && Boolean(await db.first(
      'SELECT 1 FROM admin_sessions WHERE token_hash = ? AND expires_at > ?', await hash(token), Date.now()));
  }

  async function allowed(bucket, subject, max, ms) {
    const now = Date.now();
    if (Math.random() < 0.01) await db.run('DELETE FROM request_limits WHERE expires_at <= ?', now);
    return Boolean(await db.first(`INSERT INTO request_limits(bucket, subject, count, expires_at) VALUES (?, ?, 1, ?)
      ON CONFLICT(bucket, subject) DO UPDATE SET count = CASE WHEN expires_at <= ? THEN 1 ELSE count + 1 END,
        expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
      WHERE expires_at <= ? OR count < ? RETURNING count`, bucket, subject, now + ms, now, now, now, max));
  }

  function throttled(res, ms) {
    res.set('Retry-After', String(Math.ceil(ms / 1000)));
    return send(res, 429, { error: 'Too many requests. Try again in a moment.' });
  }

  async function capture(res, input, subject) {
    const name = text(input.name);
    const email = text(input.email).toLowerCase();
    const course = input.course;
    const channel = input.source;
    const requestId = input.requestId;
    const message = text(input.message);
    if (name.length < 2 || name.length > 100) return send(res, 400, { error: 'Enter a name between 2 and 100 characters.' });
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'Enter a valid email address.' });
    if (typeof course !== 'string' || (course !== '' && !courses.some(item => item.id === course))) return send(res, 400, { error: 'Choose a course or select “Not sure yet”.' });
    if (typeof input.message !== 'string' || message.length > 1000 || input.consent !== true) {
      return send(res, 400, { error: 'Keep the message at 1,000 characters or fewer and confirm that we can use your details to follow up.' });
    }
    if (!['guidance', 'assistant', 'course'].includes(channel) || typeof requestId !== 'string' || !uuid.test(requestId)) {
      return send(res, 400, { error: 'Reload the page and submit your inquiry again.' });
    }

    if (!await allowed('lead', subject, 8, 60000)) return throttled(res, 60000);
    const now = new Date().toISOString();
    const inserted = await db.first(`INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(request_id) DO NOTHING RETURNING id`, crypto.randomUUID(), requestId, name, email, course, message, channel, 'new', now, now);
    if (inserted) return send(res, 201, { reference: inserted.id, status: 'received' });
    const existing = await db.first('SELECT id, name, email, course, message, source FROM leads WHERE request_id = ?', requestId);
    const fields = { name, email, course, message, source: channel };
    if (!existing || !Object.entries(fields).every(([key, value]) => value === existing[key])) {
      return send(res, 409, { error: 'This request was already submitted with different details. Start a new inquiry.' });
    }
    return send(res, 200, { reference: existing.id, status: 'received' });
  }

  async function list(res, url) {
    const status = url.searchParams.get('status') || '';
    const query = (url.searchParams.get('q') || '').trim().slice(0, 100);
    const page = Number(url.searchParams.get('page') || 1);
    if ((status && !statuses.includes(status)) || !Number.isSafeInteger(page) || page < 1 || page > 100000) {
      return send(res, 400, { error: 'Choose a valid status or page.' });
    }
    const where = `WHERE (? = '' OR status = ?) AND (? = '' OR instr(lower(name), lower(?)) > 0 OR instr(email, lower(?)) > 0 OR instr(id, lower(?)) > 0)`;
    const args = [status, status, query, query, query, query];
    const [filtered, leads, grouped, activity] = await Promise.all([
      db.first(`SELECT count(*) AS total FROM leads ${where}`, ...args),
      db.all(`SELECT id, name, email, course, message, source, status, created_at, updated_at
        FROM leads ${where} ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET ?`, ...args, (page - 1) * 15),
      db.all('SELECT status, count(*) AS total FROM leads GROUP BY status'),
      db.all('SELECT lead_id, event, detail, created_at FROM workflow_events ORDER BY id DESC LIMIT 12')
    ]);
    const { total } = filtered;
    const counts = { new: 0, contacted: 0, closed: 0 };
    for (const item of grouped) counts[item.status] = item.total;
    return send(res, 200, { leads, counts, activity, page, total, pages: Math.max(1, Math.ceil(total / 15)) });
  }

  async function changeStatus(res, input) {
    if (typeof input.id !== 'string' || !uuid.test(input.id) || !statuses.includes(input.status) || !statuses.includes(input.from)) {
      return send(res, 400, { error: 'Choose a valid follow-up status.' });
    }
    if (transitions[input.from].includes(input.status)) {
      const updated = await db.first('UPDATE leads SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id',
        input.status, new Date().toISOString(), input.id, input.from);
      if (updated) return send(res, 200, { status: input.status });
    }
    const lead = await db.first('SELECT status FROM leads WHERE id = ?', input.id);
    if (!lead) return send(res, 404, { error: 'Inquiry not found.' });
    if (lead.status === input.status) return send(res, 200, { status: input.status });
    return send(res, 409, { error: 'This inquiry changed. Refresh the dashboard and try again.' });
  }

  async function chat(res, input, subject) {
    const messages = input.messages;
    if (!Array.isArray(messages) || !messages.length || messages.length > 7 || messages.length % 2 === 0 || messages.some((message, index) =>
      !message || message.role !== (index % 2 ? 'assistant' : 'user') || !text(message.content) || message.content.length > (index % 2 ? 2500 : 600))) {
      return send(res, 400, { error: 'Enter a question of 600 characters or fewer.' });
    }
    if (!assistant.configured) return send(res, 503, { error: 'The AI service is not configured. Browse the course library or request guidance.' });
    if (!await allowed('chat', subject, 8, 60000)) return throttled(res, 60000);
    if (!await allowed('chat-global', 'all', 40, 10 * 60000)) return throttled(res, 10 * 60000);
    try {
      const result = await assistant.answer(messages.map(({ role, content }) => ({ role, content: content.trim() })));
      return send(res, 200, result);
    } catch (error) {
      console.error('AI request failed:', error.name === 'SyntaxError' ? 'invalid model output' : error.message);
      return send(res, 502, {
        error: 'The AI service could not answer right now. You can retry or request guidance.',
        upstreamStatus: error.upstreamStatus,
        reason: error.upstreamReason || (error.name === 'SyntaxError' ? 'INVALID_MODEL_OUTPUT' : error.name)
      });
    }
  }

  return async function dispatch(req, res, url, input, peer) {
    const route = `${req.method} ${url.pathname}`;
    if (route === 'POST /api/assistant') return chat(res, input, await hash(peer || 'unknown'));
    if (route === 'POST /api/leads') return capture(res, input, await hash(peer || 'unknown'));
    if (route === 'POST /api/admin/session') {
      if (!accessCode) return send(res, 503, { error: 'Admin access is disabled. Set ADMIN_ACCESS_CODE on the server.' });
      if (!await allowed('admin', await hash(peer || 'unknown'), 5, 60000)) return throttled(res, 60000);
      if (!await matchesCode(text(input.code), accessCode)) return send(res, 401, { error: 'Invalid admin access code.' });
      const now = Date.now();
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
      const previous = cookie(req, adminCookie) || '';
      await db.run('DELETE FROM admin_sessions WHERE expires_at <= ? OR token_hash = ?', now, await hash(previous));
      await db.run('INSERT INTO admin_sessions VALUES (?, ?)', await hash(token), now + lease * 1000);
      setCookie(res, adminCookie, token, lease, secure);
      return send(res, 200, { signedIn: true });
    }
    if (route === 'POST /api/admin/logout') {
      const previous = cookie(req, adminCookie);
      if (previous) await db.run('DELETE FROM admin_sessions WHERE token_hash = ?', await hash(previous));
      setCookie(res, adminCookie, '', 0, secure);
      return send(res, 200, { signedIn: false });
    }
    if (!await authorized(req)) return send(res, 401, { error: 'Sign in to open the admissions dashboard.' });
    if (route === 'GET /api/admin/leads') return list(res, url);
    if (route === 'POST /api/admin/status') return changeStatus(res, input);
    return send(res, 404, { error: 'Page not found.' });
  };
}
