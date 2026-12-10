#!/usr/bin/env node
// Runs a plugin's package tests on a stand: `grok test --host <alias> --skip-node`, with a browser for Puppeteer.
// The Node pass is skipped because it cannot load u2 plugins (DG.U2 exists only in the browser).
//
//   node scripts/plugin-test.mjs <alias> <plugin folder> [more grok test flags]
//   e.g. ... --skip-build --skip-publish --category "My viewer" --test "follows the current row"
//   --chrome-no-sandbox: for containers and sandboxes where Chrome's own sandbox cannot start
//
// Without --skip-build --skip-publish, grok test builds the plugin and publishes it in debug mode first.

import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [alias, dir, ...rest] = process.argv.slice(2);
if (!alias || !dir || !fs.existsSync(path.join(dir, 'package.json'))) {
  console.error('usage: node scripts/plugin-test.mjs <alias> <plugin folder> [grok test flags]');
  process.exit(2);
}
const env = {...process.env, PUPPETEER_SKIP_DOWNLOAD: 'true'};
if (!env.PUPPETEER_EXECUTABLE_PATH) {
  // Playwright's Chromium (npx playwright install chromium) serves Puppeteer as well
  const {chromium} = await import('playwright');
  if (fs.existsSync(chromium.executablePath()))
    env.PUPPETEER_EXECUTABLE_PATH = chromium.executablePath();
}
// --chrome-no-sandbox: in a container or sandbox, Chrome's own sandbox cannot start; launch it without
const noSandbox = rest.includes('--chrome-no-sandbox');
const flags = rest.filter((a) => a !== '--chrome-no-sandbox');
if (noSandbox && env.PUPPETEER_EXECUTABLE_PATH && process.platform !== 'win32') {
  const wrapper = path.join(os.tmpdir(), `chrome-no-sandbox-${process.pid}`);
  fs.writeFileSync(wrapper, `#!/bin/sh\nexec ${JSON.stringify(env.PUPPETEER_EXECUTABLE_PATH)} --no-sandbox "$@"\n`, {mode: 0o755});
  env.PUPPETEER_EXECUTABLE_PATH = wrapper;
}
const args = ['test', '--host', alias, ...(flags.includes('--skip-node') ? [] : ['--skip-node']), ...flags];
console.error(`grok ${args.join(' ')}   (in ${dir})`);
const child = spawn('grok', args, {cwd: dir, env, stdio: 'inherit', shell: process.platform === 'win32'});
child.on('close', (code) => process.exit(code ?? 1));
