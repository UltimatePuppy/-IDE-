import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../orbit-source-v9/orbit-source/', import.meta.url));
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
const scripts = walk(join(root, 'dist')).filter(path => path.endsWith('.js')).sort();
for (const path of scripts) run(['--check', path]);
console.log('JavaScript syntax checks passed: ' + scripts.length);
const tests = walk(join(root, 'tests')).filter(path => path.endsWith('.test.mjs')).sort();
if (!tests.length) throw new Error('No tests found');
run(['--test', ...tests]);
