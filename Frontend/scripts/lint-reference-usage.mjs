#!/usr/bin/env node
// Architecture check for feature code (P1-45). It fails when:
//  1. a feature hardcodes an option list for a reference (status, type, method, result...) instead of
//     loading it from the lookup API, so labels cannot be localized on the server;
//  2. a feature uses a raw text input for a lookup-backed field (an Id or Code binding) instead of a
//     Smart UI select or searchable control.
// A line that must stay static can carry the comment lint-allow-static.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const featuresDir = join(frontendRoot, 'src', 'app', 'features');
const ALLOW = 'lint-allow-static';

const STATIC_LIST = /\b(?:options|choices|statuses|types|methods|reasons|results|categories)\w*\s*(?::[^=\n]*)?=\s*\[/i;
const OPTION_SHAPE = /\b(?:label|code|value|name)\s*:/;
const RAW_LOOKUP_INPUT = /<input\b[^>]*?(?:formControlName|name|\[\(?ngModel\)?\])="(?:\w*[a-z](?:Id|Code)|code|id)"/;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return walk(path);
    }
    const isSource = /\.(ts|html)$/.test(entry.name) && !/\.spec\.ts$/.test(entry.name);
    return isSource ? [path] : [];
  });
}

const problems = [];

for (const file of walk(featuresDir)) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  const rel = relative(frontendRoot, file);

  if (file.endsWith('.ts')) {
    lines.forEach((line, index) => {
      if (line.includes(ALLOW) || !STATIC_LIST.test(line)) {
        return;
      }
      const chunk = lines.slice(index, index + 8).join('\n');
      if (chunk.includes('{') && OPTION_SHAPE.test(chunk)) {
        problems.push(`${rel}:${index + 1} hardcoded reference list. Load it from the lookup API.`);
      }
    });
  }

  if (file.endsWith('.html')) {
    for (const match of text.matchAll(/<input\b[^>]*>/g)) {
      const tag = match[0];
      if (tag.includes(ALLOW) || !RAW_LOOKUP_INPUT.test(tag)) {
        continue;
      }
      const line = text.slice(0, match.index).split('\n').length;
      problems.push(`${rel}:${line} raw text input for a lookup-backed field. Use app-select or app-searchable-select.`);
    }
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} architecture problem(s) found.`);
  process.exit(1);
}

console.log('Architecture check passed.');
