import { mkdir, readFile, writeFile } from 'node:fs/promises';

const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/learn.html': ['learn.html', 'text/html; charset=utf-8'],
  '/landing.js': ['landing.js', 'text/javascript; charset=utf-8'],
  '/landing.css': ['landing.css', 'text/css; charset=utf-8'],
  '/landing.js.LEGAL.txt': ['landing.js.LEGAL.txt', 'text/plain; charset=utf-8'],
  '/plus-jakarta-sans.woff2': ['plus-jakarta-sans.woff2', 'font/woff2'],
  '/plus-jakarta-sans.OFL.txt': ['plus-jakarta-sans.OFL.txt', 'text/plain; charset=utf-8'],
  '/favicon.png': ['favicon.png', 'image/png'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/admissions.js': ['admissions.js', 'text/javascript; charset=utf-8']
};
const embedded = await Promise.all(Object.entries(assets).map(async ([path, [filename, type]]) => [
  path, { type, body: (await readFile(`public/${filename}`)).toString('base64') }
]));

await mkdir('.sites-build', { recursive: true });
await mkdir('dist/.openai/drizzle/meta', { recursive: true });
await writeFile('.sites-build/entry.js', `
import { createApi, securityHeaders } from '../api.js';
import { d1Storage } from '../storage.js';
const assets = new Map(${JSON.stringify(embedded)});
export default { fetch(request, env) {
  const { pathname } = new URL(request.url);
  if (pathname === '/healthz' || pathname.startsWith('/api/')) {
    return createApi(d1Storage(env.DB), env)(request, request.headers.get('CF-Connecting-IP'));
  }
  const asset = assets.get(pathname === '/index.html' ? '/' : pathname);
  if (!asset || !['GET', 'HEAD'].includes(request.method)) return new Response('Page not found', { status: 404 });
  const headers = securityHeaders();
  headers.set('Content-Type', asset.type);
  headers.set('Cache-Control', 'no-cache');
  const body = request.method === 'HEAD' ? null : Uint8Array.from(atob(asset.body), char => char.charCodeAt(0));
  return new Response(body, { headers });
} };
`);

const migrations = [
  { source: 'schema.sql', tag: '0000_courseflow', when: 1796169600000 },
  { source: 'migrations/0001_students.sql', tag: '0001_students', when: 1796227200000 }
];
for (const { source, tag } of migrations) {
  const sql = (await readFile(source, 'utf8')).replace(/;\s*(?=CREATE )/g, ';\n--> statement-breakpoint\n');
  await writeFile(`dist/.openai/drizzle/${tag}.sql`, sql);
}
await writeFile('dist/.openai/drizzle/meta/_journal.json', JSON.stringify({
  version: '7', dialect: 'sqlite', entries: migrations.map(({ tag, when }, idx) => ({ idx, version: '6', when, tag, breakpoints: true }))
}, null, 2) + '\n');
