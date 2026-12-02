import { createAdmissions, learnerId } from './admissions.js';
import { createAssistant } from './assistant.js';
import { courses } from './courses.js';
import { createStudents } from './students.js';

export function securityHeaders() {
  return new Headers({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'"
  });
}

const publicCourses = courses.map(course => ({
  ...course,
  lessons: course.lessons.map(lesson => ({
    ...lesson,
    quiz: { question: lesson.quiz.question, options: lesson.quiz.options }
  }))
}));

function send(headers, status, value) {
  headers.set('Cache-Control', 'no-store');
  return Response.json(value, { status, headers });
}

async function readJson(req) {
  const limit = 16384;
  if (!req.body || Number(req.headers.get('Content-Length')) > limit) return null;
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) return null;
      raw += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(raw + decoder.decode());
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function createApi(db, env) {
  const production = env.NODE_ENV === 'production';
  const assistant = createAssistant(env);
  const admissions = createAdmissions({ db, assistant, env, send });
  const students = createStudents(db, env, send);
  const learningProfile = (student, req, headers) => student ? `student:${student.id}` : learnerId(req, headers, production);

  async function state(learner) {
    const [enrolled, saved, completed, notes] = await Promise.all([
      db.all('SELECT course FROM learner_enrollment WHERE learner = ? ORDER BY enrolled_at DESC, course', learner),
      db.all('SELECT course FROM learner_bookmark WHERE learner = ? ORDER BY course', learner),
      db.all('SELECT course, lesson, completed_at AS date FROM learner_completion WHERE learner = ? ORDER BY completed_at DESC', learner),
      db.all('SELECT course, lesson, body FROM learner_note WHERE learner = ?', learner)
    ]);
    return { enrolled: enrolled.map(row => row.course), saved: saved.map(row => row.course), completed, notes };
  }

  async function handle(req, headers, peer) {
    const url = new URL(req.url);
    const { pathname } = url;
    if (pathname === '/healthz' && req.method === 'GET') {
      await db.first('SELECT 1 FROM leads LIMIT 1');
      return send(headers, 200, { status: 'ok' });
    }
    if (pathname === '/api/bootstrap' && req.method === 'GET') {
      const student = await students.profile(req);
      return send(headers, 200, { courses: publicCourses, student: student ? { email: student.email } : null,
        ...await state(learningProfile(student, req, headers)) });
    }

    const business = /^\/api\/(assistant|leads|admin\/(session|logout|leads|status))$/.test(pathname);
    if (pathname === '/api/admin/leads' && req.method === 'GET') return admissions(req, headers, url, undefined, peer);
    const route = /^\/api\/(enrollment|bookmark|answer|note)$/.exec(pathname);
    const studentRoute = /^\/api\/student\/(register|session|logout)$/.exec(pathname);
    if ((!route && !business && !studentRoute) || req.method !== 'POST') return send(headers, 404, { error: 'Page not found.' });
    if (req.headers.get('sec-fetch-site') === 'cross-site') return send(headers, 403, { error: 'Open CourseFlow directly to submit this request.' });
    if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return send(headers, 415, { error: 'Send JSON for this request.' });
    }
    const input = await readJson(req);
    if (!input) return send(headers, 400, { error: 'Invalid request.' });
    if (business) return admissions(req, headers, url, input, peer);
    if (studentRoute) return students.handle(req, headers, studentRoute[1], input, peer);
    const learner = learningProfile(await students.profile(req), req, headers);
    const course = courses.find(item => item.id === input.course);
    if (!course) return send(headers, 404, { error: 'Course not found.' });

    if (route[1] === 'enrollment') {
      await db.run('INSERT OR IGNORE INTO learner_enrollment VALUES (?, ?, ?)', learner, course.id, new Date().toISOString());
      return send(headers, 200, await state(learner));
    }
    if (route[1] === 'bookmark') {
      if (typeof input.saved !== 'boolean') return send(headers, 400, { error: 'Invalid bookmark status.' });
      if (input.saved) await db.run('INSERT OR IGNORE INTO learner_bookmark VALUES (?, ?)', learner, course.id);
      else await db.run('DELETE FROM learner_bookmark WHERE learner = ? AND course = ?', learner, course.id);
      return send(headers, 200, await state(learner));
    }

    const lesson = course.lessons.find(item => item.id === input.lesson);
    if (!lesson) return send(headers, 404, { error: 'Lesson not found.' });
    if (!await db.first('SELECT 1 FROM learner_enrollment WHERE learner = ? AND course = ?', learner, course.id)) {
      return send(headers, 409, { error: 'Enroll in this course to save lesson work.' });
    }
    if (route[1] === 'note') {
      if (typeof input.body !== 'string' || input.body.length > 4000) {
        return send(headers, 400, { error: 'Notes must be 4,000 characters or fewer.' });
      }
      if (input.body.trim()) {
        await db.run(`INSERT INTO learner_note VALUES (?, ?, ?, ?) ON CONFLICT(learner, course, lesson) DO UPDATE SET body = excluded.body`,
          learner, course.id, lesson.id, input.body);
      } else {
        await db.run('DELETE FROM learner_note WHERE learner = ? AND course = ? AND lesson = ?', learner, course.id, lesson.id);
      }
      return send(headers, 200, await state(learner));
    }

    if (!Number.isInteger(input.option) || input.option < 0 || input.option >= lesson.quiz.options.length) {
      return send(headers, 400, { error: 'Choose an answer first.' });
    }
    const correct = input.option === lesson.quiz.answer;
    if (!correct) return send(headers, 200, { correct, feedback: 'That answer is incorrect. Review the lesson and try again.' });
    await db.run('INSERT OR IGNORE INTO learner_completion VALUES (?, ?, ?, ?)', learner, course.id, lesson.id, new Date().toISOString());
    return send(headers, 200, { ...await state(learner), correct, feedback: lesson.quiz.explanation });
  }

  return async (req, peer) => {
    const headers = securityHeaders();
    try {
      return await handle(req, headers, peer);
    } catch (error) {
      console.error(error.message);
      return send(headers, 500, { error: 'Something went wrong. Please try again.' });
    }
  };
}
