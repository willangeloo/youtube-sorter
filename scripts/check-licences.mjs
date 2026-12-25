// Fails if a locked dependency has a licence outside the list (contract N10).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PERMISSIVE = new Set([
  'MIT', 'MIT-0', 'Apache-2.0', 'Apache-2.0 WITH LLVM-exception', 'BSD-2-Clause', 'BSD-3-Clause', 'BSD-1-Clause', 'ISC',
  '0BSD', 'Zlib', 'BSL-1.0', 'Unlicense', 'CC0-1.0', 'Unicode-3.0', 'BlueOak-1.0.0',
]);
// File-level copyleft, used unmodified. Decision 15 in docs/DECISIONS.md.
const MPL_EXCEPTIONS = new Set(['cssparser', 'cssparser-macros', 'dtoa-short', 'option-ext', 'selectors', 'lightningcss']);

/** Reads simple SPDX expressions: "A OR B", "(A OR B) AND C", and the old "A/B". */
function permissive(expression) {
  const text = expression.replaceAll('/', ' OR ').trim();
  const split = (word) => {
    const parts = [];
    let depth = 0;
    let part = '';
    for (const token of text.split(/(\(|\)|\s+)/)) {
      if (token === '(') depth++;
      if (token === ')') depth--;
      if (depth === 0 && token === word) {
        parts.push(part);
        part = '';
      } else part += token;
    }
    return [...parts, part];
  };
  const and = split('AND');
  if (and.length > 1) return and.every(permissive);
  const or = split('OR');
  if (or.length > 1) return or.some(permissive);
  if (text.startsWith('(') && text.endsWith(')')) return permissive(text.slice(1, -1));
  return PERMISSIVE.has(text);
}

const npm = Object.entries(JSON.parse(readFileSync('package-lock.json', 'utf8')).packages)
  .filter(([path]) => path !== '')
  .map(([path, p]) => ({ name: path.split('node_modules/').pop(), licence: p.license }));
const cargo = JSON.parse(
  execFileSync('cargo', ['metadata', '--locked', '--format-version', '1', '--manifest-path', 'src-tauri/Cargo.toml'], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  }),
).packages.map((p) => ({ name: p.name, licence: p.license }));

const all = [...npm, ...cargo];
const bad = all.filter((p) => !permissive(p.licence ?? ''));
const known = (p) => p.licence === 'MPL-2.0' && MPL_EXCEPTIONS.has(p.name.replace(/-(android|darwin|freebsd|linux|win32).*/, ''));
for (const p of bad) console.log(`${known(p) ? 'exception' : 'NOT ALLOWED'}: ${p.name} (${p.licence})`);
console.log(`${npm.length} npm and ${cargo.length} Rust packages checked.`);
process.exitCode = bad.every(known) ? 0 : 1;
