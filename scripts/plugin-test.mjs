#!/usr/bin/env node
// Runs a plugin's package tests on a stand: `grok test --host <alias> --skip-node`, with a browser for Puppeteer.
// The Node pass is skipped because it cannot load u2 plugins (DG.U2 exists only in the browser).
//
//   node scripts/plugin-test.mjs <alias> <plugin folder> [more grok test flags]
//   e.g. ... --skip-build --skip-publish --category "My viewer" --test "follows the current row"
//
// Without --skip-build --skip-publish, grok test builds the plugin and publishes it in debug mode first.

import {spawn} from 'node:child_process';
import fs from 'node:fs';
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
const args = ['test', '--host', alias, ...(rest.includes('--skip-node') ? [] : ['--skip-node']), ...rest];
console.error(`grok ${args.join(' ')}   (in ${dir})`);
const child = spawn('grok', args, {cwd: dir, env, stdio: 'inherit', shell: process.platform === 'win32'});
child.on('close', (code) => process.exit(code ?? 1));
