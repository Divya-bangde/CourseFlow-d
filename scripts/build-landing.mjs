import { build } from 'esbuild';
import { courses } from '../courses.js';

const catalog = courses.map(({ id, title, category, level, description, lessons }) => ({
  id, title, category, level, description, lessons: lessons.map(lesson => lesson.title)
}));

await build({
  entryPoints: ['landing/entry.tsx'],
  outfile: 'public/landing.js',
  bundle: true,
  minify: true,
  jsx: 'automatic',
  format: 'esm',
  legalComments: 'linked',
  target: ['es2020', 'safari16'],
  define: { 'process.env.NODE_ENV': '"production"', COURSEFLOW_CATALOG: JSON.stringify(catalog) }
});
