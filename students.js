import { cookie, setCookie } from './admissions.js';
import { encode, hash, hex, rateAllowed } from './request-limits.js';

const lifetime = 30 * 24 * 3600;
const validToken = token => /^[a-f0-9]{64}$/.test(token || '');
const dummySalt = '0'.repeat(32);
const dummyHash = '0'.repeat(64);

async function passwordHash(password, salt, pepper) {
  const key = await crypto.subtle.importKey('raw', encode(JSON.stringify([password, pepper])), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encode(salt), iterations: 100000 }, key, 256);
  return hex(new Uint8Array(bits));
}

function equals(expected, actual) {
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  return difference === 0;
}

export function createStudents(db, env, send) {
  const secure = env.NODE_ENV === 'production';
  const sessionName = secure ? '__Host-cf_student' : 'cf_student';
  const pepper = env.STUDENT_PASSWORD_PEPPER || '';

  async function profile(req) {
    const token = cookie(req, sessionName);
    if (!validToken(token)) return null;
    return await db.first(`SELECT students.id, students.email FROM student_sessions
      JOIN students ON students.id = student_sessions.student_id WHERE token_hash = ? AND expires_at > ?`,
      await hash(token), Date.now()) || null;
  }

  async function revoke(req) {
    const token = cookie(req, sessionName);
    if (validToken(token)) await db.run('DELETE FROM student_sessions WHERE token_hash = ?', await hash(token));
  }

  async function handle(req, headers, route, input, peer) {
    if (route === 'logout') {
      await revoke(req);
      setCookie(headers, sessionName, '', 0, secure);
      return send(headers, 200, { signedIn: false });
    }
    if (secure && !pepper) return send(headers, 503, { error: 'Student sign-in is temporarily unavailable.' });
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return send(headers, 400, { error: 'Enter a valid email address.' });
    }
    const password = input.password;
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return send(headers, 400, { error: 'Use a password between 12 and 128 characters.' });
    }
    if (!await rateAllowed(db, 'student-auth-peer', await hash(peer || 'unknown'), 30, 60000)
        || !await rateAllowed(db, 'student-auth-email', await hash(email), 8, 10 * 60000)) {
      return send(headers, 429, { error: 'Too many sign-in attempts. Try again in a few minutes.' });
    }

    let student;
    if (route === 'register') {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      student = await db.first(`INSERT INTO students VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING RETURNING id`,
        crypto.randomUUID(), email, salt, await passwordHash(password, salt, pepper));
      if (!student) return send(headers, 409, { error: 'An account already uses this email. Sign in instead.' });
    } else {
      student = await db.first('SELECT id, password_salt, password_hash FROM students WHERE email = ?', email);
      const actual = await passwordHash(password, student?.password_salt || dummySalt, pepper);
      if (!equals(student?.password_hash || dummyHash, actual) || !student) {
        return send(headers, 401, { error: 'That email and password do not match.' });
      }
    }

    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    await revoke(req);
    await db.run('DELETE FROM student_sessions WHERE expires_at <= ?', Date.now());
    await db.run('INSERT INTO student_sessions VALUES (?, ?, ?)', await hash(token), student.id, Date.now() + lifetime * 1000);
    setCookie(headers, sessionName, token, lifetime, secure);
    return send(headers, route === 'register' ? 201 : 200, { signedIn: true });
  }

  return { profile, handle };
}
