#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const buildScript = path.resolve(__dirname, '..', 'skills', 'html-doc-kit', 'scripts', 'build_page.py');
const args = process.argv.slice(2);

for (const py of ['python3', 'python']) {
  const res = spawnSync(py, [buildScript, ...args], { stdio: 'inherit' });
  if (res.error && res.error.code === 'ENOENT') continue;
  if (res.error) {
    console.error(`[FAIL] Failed to launch ${py}: ${res.error.message}`);
    process.exit(1);
  }
  process.exit(res.status ?? 1);
}

console.error('[FAIL] Python 3.9+ is required to run html-doc-kit.');
process.exit(1);
