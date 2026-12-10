#!/usr/bin/env node
// Runs JavaScript inside a logged-in Datagrok page on a stand and prints what it returns, as JSON.
// The file is the body of an async function with `grok`, `ui` and `DG` in scope; `return` a value.
// Use it to try an API before writing code, to check what a plugin exposes on the stand, or to
// probe a published plugin (open a view, read the DOM, time something).
//
//   node scripts/stand-eval.mjs <alias> <file.js> [--arg <text>] [--timeout 300] [--shot out.png] [--headed]
//        [--chrome <path to a Chrome or Chromium binary>]
//
// --arg is passed to the code as `arg` (a string; JSON.parse it for structured input). scripts/probes/ has
// ready-made probes, for example `node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg Bio`.
//
// Login goes through `grok s token --host <alias>`, so it works for any stand the grok CLI can reach.
// Console errors from the page go to stderr. --shot saves a screenshot after the code ran.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import yaml from 'js-yaml';
import {chromium} from 'playwright';

function usage(message) {
  if (message)
    console.error(message);
  console.error('usage: node scripts/stand-eval.mjs <alias> <file.js> [--arg <text>] [--timeout 300] [--shot out.png] [--headed] [--chrome <path>]');
  process.exit(2);
}

const argv = process.argv.slice(2);
const positional = [];
const opts = {timeout: 300};
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--headed')
    opts[argv[i].slice(2)] = true;
  else if (argv[i].startsWith('--'))
    opts[argv[i].slice(2)] = argv[++i];
  else
    positional.push(argv[i]);
}
const [alias, file] = positional;
if (!alias || !file)
  usage();
if (!fs.existsSync(file))
  usage(`no file ${file}`);

const config = yaml.load(fs.readFileSync(path.join(os.homedir(), '.grok', 'config.yaml'), 'utf8'));
const server = config?.servers?.[alias];
if (!server)
  usage(`no alias "${alias}" in ~/.grok/config.yaml (node scripts/stand.mjs list)`);
const webRoot = server.url.replace(/\/api\/?$/, '');

// the token comes with its "Bearer " prefix, which the platform keeps in the auth cookie as is
const token = execFileSync('grok', ['s', 'token', '--host', alias], {encoding: 'utf8',
  shell: process.platform === 'win32'}).trim();

const body = fs.readFileSync(file, 'utf8');
const killer = setTimeout(() => {
  console.error(`TIMEOUT after ${opts.timeout} s`);
  process.exit(3);
}, Number(opts.timeout) * 1000);

const launch = {headless: !opts.headed};
if (opts.chrome ?? process.env.DG_CHROME)
  launch.executablePath = opts.chrome ?? process.env.DG_CHROME;
const browser = await chromium.launch(launch);
let exitCode = 0;
try {
  const context = await browser.newContext({viewport: {width: 1600, height: 1000}, deviceScaleFactor: 2});
  await context.addCookies([{name: 'auth', value: token, url: webRoot}]);
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error')
      console.error('console.error:', m.text().slice(0, 500));
  });
  page.on('pageerror', (e) => console.error('pageerror:', String(e).slice(0, 500)));
  await page.goto(`${webRoot}/oauth/`, {waitUntil: 'domcontentloaded'});
  await page.evaluate((t) => window.localStorage.setItem('auth', t), token);
  await page.goto(webRoot, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => window.grok?.shell != null && document.querySelector('.grok-preloader') == null,
    null, {timeout: 180000});
  // the shell finishes its first layout and package init a moment after grok appears
  await page.waitForTimeout(2000);
  const result = await page.evaluate(`(async () => {
    const grok = window.grok, ui = window.ui, DG = window.DG;
    const arg = ${JSON.stringify(opts.arg ?? null)};
    ${body}
  })()`);
  console.log(JSON.stringify(result ?? null, null, 1));
  if (opts.shot)
    await page.screenshot({path: opts.shot});
} catch (e) {
  console.error(String(e?.message ?? e).slice(0, 2000));
  exitCode = 1;
} finally {
  clearTimeout(killer);
  await browser.close();
}
process.exit(exitCode);
