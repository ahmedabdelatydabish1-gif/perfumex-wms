// Label check (tasks20 T232, CLAUDE.md rule 7): every simulated part is named Simulated in code and labelled on screen.
// 1. Every backend class named Simulated* exists behind an interface (its file declares ": I...").
// 2. Every AI page under Frontend/src/app/features/ai shows a Real/Simulated/Planned label (app-ai-status-label or a status label).
// 3. Every feature in docs/FEATURE_CATALOG.md has a status of Real, Simulated or Planned.
// Run from the repo root or Frontend/: node scripts/check-labels.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];

function walk(dir, ext, out = []) {
  for (const name of readdirSync(dir)) {
    if (['bin', 'obj', 'node_modules', '.angular', 'dist'].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

for (const file of walk(join(root, 'Backend', 'src'), '.cs')) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/class (Simulated\w+)([^{\n]*)/g)) {
    if (!/:\s*I[A-Z]/.test(m[2])) problems.push(`${relative(root, file)}: ${m[1]} is not behind an interface`);
  }
}

for (const file of walk(join(root, 'Frontend', 'src', 'app', 'features', 'ai'), '.page.ts')) {
  const text = readFileSync(file, 'utf8');
  if (!/app-ai-status-label|ai\.status\.|'label ' \+/.test(text)) problems.push(`${relative(root, file)}: no Real/Simulated/Planned label`);
}

const catalog = readFileSync(join(root, 'docs', 'FEATURE_CATALOG.md'), 'utf8');
const rows = [...catalog.matchAll(/^\| (F\d{2}) \|([^\n]*)$/gm)];
for (const [, id, rest] of rows) {
  if (!/\| (Real|Simulated|Planned) \|/.test(rest)) problems.push(`FEATURE_CATALOG ${id}: no Real/Simulated/Planned status`);
}

if (problems.length) {
  console.error(`Label check failed (${problems.length}):\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log(`Label check passed: ${rows.length} catalog features labelled; simulated classes behind interfaces; AI pages labelled.`);
