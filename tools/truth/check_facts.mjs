// The truth gate. After `astro build`, every number in the visible text of every page must be either
// an approved fact (src/data/facts.json, each with its source) or a value from a generated data file
// (src/data/replay.json, src/data/scenes.json). Anything else fails the build.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.join(ROOT, 'dist');

const norm = (s) => {
  const v = Number(String(s).replace(/[−–]/g, '-').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(v) ? Math.abs(v) : null;
};

function collectNumbers(value, out) {
  if (typeof value === 'number') {
    out.add(Math.abs(value));
    out.add(Math.abs(Number(value.toFixed(1))));
    out.add(Math.abs(Number(value.toFixed(2))));
    out.add(Math.abs(Math.round(value)));
    out.add(Math.abs(Number((value / 1024).toFixed(0))));
  } else if (typeof value === 'string') {
    for (const m of value.matchAll(/[−-]?\d+(?:\.\d+)?/g)) out.add(norm(m[0]));
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectNumbers(v, out);
  }
}

const allowed = new Set();
const facts = JSON.parse(await readFile(path.join(ROOT, 'src/data/facts.json'), 'utf8'));
for (const f of facts.facts) for (const n of f.numbers) allowed.add(norm(n));
for (const file of ['replay.json', 'scenes.json', 'game.json']) {
  collectNumbers(JSON.parse(await readFile(path.join(ROOT, 'src/data', file), 'utf8')), allowed);
}

async function htmlFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await htmlFiles(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const visible = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, (svg) => svg.replace(/<[^>]+>/g, ' ')) // keep SVG text, drop geometry
    .replace(/<head[\s\S]*?<\/head>/i, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ');

const failures = [];
for (const file of await htmlFiles(DIST)) {
  const text = visible(await readFile(file, 'utf8'));
  for (const m of text.matchAll(/(?<![\w.])[−-]?\d+(?:[.,]\d+)?(?![\w])/g)) {
    const n = norm(m[0].replace(',', '.'));
    if (n === null || allowed.has(n)) continue;
    const i = m.index ?? 0;
    failures.push(`${path.relative(DIST, file)}: "${m[0]}" in “…${text.slice(Math.max(0, i - 40), i + 30).replace(/\s+/g, ' ')}…”`);
  }
}

if (failures.length) {
  console.error(`truth gate: ${failures.length} number(s) are not approved facts or generated data:\n` + failures.join('\n'));
  process.exit(1);
}
console.log('truth gate: every rendered number is approved or generated.');
