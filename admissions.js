import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { courses } from './courses.js';

const statuses = ['new', 'contacted', 'closed'];
const transitions = { new: ['contacted', 'closed'], contacted: ['new', 'closed'], closed: ['new'] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hour = 60 * 60;

export function cookie(req, key) {
  return req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${key}=`))?.slice(key.length + 1);
}

export function setCookie(res, key, value, maxAge, secure) {
  const next = `${key}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  res.setHeader('Set-Cookie', [...(res.getHeader('Set-Cookie') || []), next]);
}

export function learnerId(req, res, secure) {
  const current = cookie(req, 'cf_learner');
  if (current && uuid.test(current)) return current;
  const learner = secure ? randomUUID() : 'local';
  if (secure) setCookie(res, 'cf_learner', learner, 180 * 24 * hour, true);
  return learner;
}

function limiter() {
  const attempts = new Map();
  return (key, max, windowMs) => {
    const now = Date.now();
    if (attempts.size >= 2000) {
      for (const [id, record] of attempts) if (record.until <= now) attempts.delete(id);
      if (!attempts.has(key) && attempts.size >= 2000) return false;
    }
    const record = attempts.get(key);
    if (!record || record.until <= now) {
      attempts.set(key, { count: 1, until: now + windowMs });
      return true;
    }
    if (record.count >= max) return false;
    record.count += 1;
    return true;
  };
}

const hash = value => createHash('sha256').update(value).digest();
const text = value => typeof value === 'string' ? value.trim() : '';

export function createAdmissions({ db, assistant, env, send }) {
  const secure = env.NODE_ENV === 'production';
  const sessions = new Map();
  const accessCode = env.ADMIN_ACCESS_CODE || '';
  const limited = limiter();
  const lease = 4 * hour;
  let activeChats = 0;
  const adminCookie = secure ? '__Host-cf_admin' : 'cf_admin';
  const insertEvent = db.prepare('INSERT INTO workflow_events(lead_id, event, detail, created_at) VALUES (?, ?, ?, ?)');

  function authorized(req) {
    const token = cookie(req, adminCookie) || '';
    return /^[A-Za-z0-9_-]{43}$/.test(token) && (sessions.get(token) || 0) > Date.now();
  }

  function source(req) {
    const peer = req.socket.remoteAddress || 'unknown';
    if (env.TRUST_PROXY === 'cloudflare') return req.headers['cf-connecting-ip'] || peer;
    return env.TRUST_PROXY === '1' ? req.headers['x-forwarded-for']?.split(',').at(-1)?.trim() || peer : peer;
  }

  function limitedTo(req, res, bucket, count, ms) {
    if (limited(`${bucket}:${source(req)}`, count, ms)) return false;
    res.setHeader('Retry-After', Math.ceil(ms / 1000));
    send(res, 429, { error: 'Too many requests. Try again in a moment.' });
    return true;
  }

  function transaction(callback) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = callback();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function capture(req, res, input) {
    if (limitedTo(req, res, 'lead', 8, 60000)) return;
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

    const result = transaction(() => {
      const fields = { name, email, course, message, source: channel };
      const existing = db.prepare('SELECT id, name, email, course, message, source FROM leads WHERE request_id = ?').get(requestId);
      if (existing) {
        return Object.entries(fields).every(([key, value]) => value === existing[key])
          ? { id: existing.id, duplicate: true } : null;
      }
      const id = randomUUID();
      const now = new Date().toISOString();
      db.prepare('INSERT INTO leads VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, requestId, name, email, course, message, channel, 'new', now, now);
      insertEvent.run(id, 'lead.captured', 'Inquiry saved and added to the follow-up queue.', now);
      return { id, duplicate: false };
    });
    if (!result) return send(res, 409, { error: 'This request was already submitted with different details. Start a new inquiry.' });
    return send(res, result.duplicate ? 200 : 201, { reference: result.id, status: 'received' });
  }

  function list(res, url) {
    const status = url.searchParams.get('status') || '';
    const query = (url.searchParams.get('q') || '').trim().slice(0, 100);
    const page = Number(url.searchParams.get('page') || 1);
    if ((status && !statuses.includes(status)) || !Number.isSafeInteger(page) || page < 1 || page > 100000) {
      return send(res, 400, { error: 'Choose a valid status or page.' });
    }
    const where = `WHERE (? = '' OR status = ?) AND (? = '' OR instr(lower(name), lower(?)) > 0 OR instr(email, lower(?)) > 0 OR instr(id, lower(?)) > 0)`;
    const args = [status, status, query, query, query, query];
    const total = db.prepare(`SELECT count(*) AS total FROM leads ${where}`).get(...args).total;
    const leads = db.prepare(`SELECT id, name, email, course, message, source, status, created_at, updated_at
      FROM leads ${where} ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET ?`).all(...args, (page - 1) * 15);
    const counts = { new: 0, contacted: 0, closed: 0 };
    for (const item of db.prepare('SELECT status, count(*) AS total FROM leads GROUP BY status').all()) counts[item.status] = item.total;
    const activity = db.prepare('SELECT lead_id, event, detail, created_at FROM workflow_events ORDER BY id DESC LIMIT 12').all();
    return send(res, 200, { leads, counts, activity, page, total, pages: Math.max(1, Math.ceil(total / 15)) });
  }

  function changeStatus(res, input) {
    if (typeof input.id !== 'string' || !uuid.test(input.id) || !statuses.includes(input.status) || !statuses.includes(input.from)) {
      return send(res, 400, { error: 'Choose a valid follow-up status.' });
    }
    const result = transaction(() => {
      const lead = db.prepare('SELECT status FROM leads WHERE id = ?').get(input.id);
      if (!lead) return 404;
      if (lead.status === input.status) return 200;
      if (lead.status !== input.from || !transitions[lead.status].includes(input.status)) return 409;
      const now = new Date().toISOString();
      db.prepare('UPDATE leads SET status = ?, updated_at = ? WHERE id = ?').run(input.status, now, input.id);
      insertEvent.run(input.id, 'lead.status_changed', `Status changed from ${lead.status} to ${input.status}.`, now);
      return 200;
    });
    if (result === 404) return send(res, 404, { error: 'Inquiry not found.' });
    if (result === 409) return send(res, 409, { error: 'This inquiry changed. Refresh the dashboard and try again.' });
    return send(res, 200, { status: input.status });
  }

  async function chat(req, res, input) {
    const messages = input.messages;
    if (!Array.isArray(messages) || !messages.length || messages.length > 7 || messages.length % 2 === 0 || messages.some((message, index) =>
      !message || message.role !== (index % 2 ? 'assistant' : 'user') || !text(message.content) || message.content.length > (index % 2 ? 2500 : 600))) {
      return send(res, 400, { error: 'Enter a question of 600 characters or fewer.' });
    }
    if (!assistant.configured) return send(res, 503, { error: 'The AI service is not configured. Browse the course library or request guidance.' });
    if (limitedTo(req, res, 'chat', 8, 60000)) return;
    if (activeChats >= (secure ? 4 : 1) || !limited('chat:all', 40, 10 * 60000)) {
      return send(res, 429, { error: 'The assistant is busy. Try again shortly.' });
    }
    activeChats += 1;
    try {
      const result = await assistant.answer(messages.map(({ role, content }) => ({ role, content: content.trim() })));
      return send(res, 200, result);
    } catch (error) {
      console.error('AI request failed:', error.name === 'SyntaxError' ? 'invalid model output' : error.message);
      return send(res, 502, { error: 'The AI service could not answer right now. You can retry or request guidance.' });
    } finally {
      activeChats -= 1;
    }
  }

  return async function dispatch(req, res, url, input) {
    const route = `${req.method} ${url.pathname}`;
    if (route === 'POST /api/assistant') return chat(req, res, input);
    if (route === 'POST /api/leads') return capture(req, res, input);
    if (route === 'POST /api/admin/session') {
      if (!accessCode) return send(res, 503, { error: 'Admin access is disabled. Set ADMIN_ACCESS_CODE on the server.' });
      if (limitedTo(req, res, 'admin', 5, 60000)) return;
      if (!timingSafeEqual(hash(text(input.code)), hash(accessCode))) return send(res, 401, { error: 'Invalid admin access code.' });
      const now = Date.now();
      for (const [token, expiry] of sessions) if (expiry <= now) sessions.delete(token);
      sessions.delete(cookie(req, adminCookie));
      if (sessions.size >= 500) return send(res, 429, { error: 'Too many active admin sessions. Sign out of an existing session and try again.' });
      const token = randomBytes(32).toString('base64url');
      sessions.set(token, now + lease * 1000);
      setCookie(res, adminCookie, token, lease, secure);
      return send(res, 200, { signedIn: true });
    }
    if (route === 'POST /api/admin/logout') {
      sessions.delete(cookie(req, adminCookie));
      setCookie(res, adminCookie, '', 0, secure);
      return send(res, 200, { signedIn: false });
    }
    if (!authorized(req)) return send(res, 401, { error: 'Sign in to open the admissions dashboard.' });
    if (route === 'GET /api/admin/leads') return list(res, url);
    if (route === 'POST /api/admin/status') return changeStatus(res, input);
    return send(res, 404, { error: 'Page not found.' });
  };
}
