import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { createApi, securityHeaders } from './api.js';
import { sqliteStorage } from './storage.js';

const env = process.env;
const production = env.NODE_ENV === 'production';
if (production && (env.ADMIN_ACCESS_CODE || '').length < 16) {
  throw new Error('Set an ADMIN_ACCESS_CODE of at least 16 characters before production deployment.');
}

const dataDirectory = resolve(env.COURSEFLOW_DATA_DIR || env.RAILWAY_VOLUME_MOUNT_PATH || 'data');
await mkdir(dataDirectory, { recursive: true });
const db = new DatabaseSync(resolve(dataDirectory, 'courseflow.sqlite'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
db.exec(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
db.exec(await readFile(new URL('./migrations/0001_students.sql', import.meta.url), 'utf8'));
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

const api = createApi(sqliteStorage(db), env);
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/learn.html', ['learn.html', 'text/html']],
  ['/landing.js', ['landing.js', 'text/javascript']],
  ['/landing.css', ['landing.css', 'text/css']],
  ['/landing.js.LEGAL.txt', ['landing.js.LEGAL.txt', 'text/plain']],
  ['/plus-jakarta-sans.woff2', ['plus-jakarta-sans.woff2', 'font/woff2']],
  ['/plus-jakarta-sans.OFL.txt', ['plus-jakarta-sans.OFL.txt', 'text/plain']],
  ['/favicon.png', ['favicon.png', 'image/png']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/admissions.js', ['admissions.js', 'text/javascript']]
]);

async function handle(req) {
  const url = new URL(req.url, 'http://localhost');
  const asset = assets.get(url.pathname);
  if (asset && req.method === 'GET') {
    const [file, mime] = asset;
    const headers = securityHeaders();
    headers.set('Content-Type', mime.startsWith('text/') ? `${mime}; charset=utf-8` : mime);
    headers.set('Cache-Control', 'no-cache');
    return new Response(await readFile(new URL(`./public/${file}`, import.meta.url)), { headers });
  }
  let peer = req.socket.remoteAddress;
  if (env.TRUST_PROXY === 'cloudflare') peer = req.headers['cf-connecting-ip'] || peer;
  if (env.TRUST_PROXY === '1') peer = req.headers['x-forwarded-for']?.split(',').at(-1)?.trim() || peer;
  const body = req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {};
  return api(new Request(url, { method: req.method, headers: req.headers, ...body }), peer);
}

async function writeResponse(res, response) {
  const headers = Object.fromEntries(response.headers);
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers['set-cookie'] = cookies;
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}

const host = env.COURSEFLOW_HOST || (production ? '0.0.0.0' : '127.0.0.1');
const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, (req, res) => {
  handle(req).then(response => writeResponse(res, response)).catch(error => {
    console.error(error.message);
    if (res.headersSent) res.end();
    else writeResponse(res, Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 }));
  });
});
server.listen(Number(env.PORT || 4173), host, () => console.log(`CourseFlow is running at http://${host}:${server.address().port}`));
