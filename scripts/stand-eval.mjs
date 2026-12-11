#!/usr/bin/env node
// Runs JavaScript inside a logged-in Datagrok page on a stand and prints what it returns, as JSON.
// The file is the body of an async function with `grok`, `ui` and `DG` in scope; `return` a value.
// Use it to try an API before writing code, to check what a plugin exposes on the stand, or to
// probe a published plugin (open a view, read the DOM, time something).
//
//   node scripts/stand-eval.mjs <alias> <file.js> [--arg <text>] [--viewport 1000x700] [--scale 2] [--timeout 300] [--shot out.png] [--headed]
//        [--chrome <path to a Chrome or Chromium binary>]
//
// --arg is passed to the code as `arg` (a string; JSON.parse it for structured input). scripts/probes/ has
// ready-made probes, for example `node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg Bio`.
// --hover "<css selector>[@fx,fy]" moves the real mouse over the first matching element after the code ran (at
// fractions fx, fy of its box; the center by default) and waits a second, so --shot shows the tooltip and the
// result reports its text. --after "<expression>" is evaluated in the page after the hovers (read a counter
// the code set up, for example) and printed as `after`.
//
// --shots <dir> lets the code take screenshots as it goes: `await shot('name')` saves <dir>/name.png of the page,
// `await shot('name', '<css selector>')` of the first matching element. The code can also call
// `await audit('<css selector>')`, which runs scripts/probes/layout-audit.js on that element and returns its report.
// scripts/probes/viewer-states.js uses both to take a viewer through every size and property extreme.
//
// Login goes through `grok s token --host <alias>`, so it works for any stand the grok CLI can reach.
// Console errors from the page go to stderr. --shot saves a screenshot after the code ran.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import yaml from 'js-yaml';
import {chromium} from 'playwright';

function usage(message) {
  if (message)
    console.error(message);
  console.error('usage: node scripts/stand-eval.mjs <alias> <file.js> [--arg <text>] [--hover <selector>[@fx,fy]] [--timeout 300] [--shot out.png] [--headed] [--chrome <path>]');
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
  const [vw, vh] = String(opts.viewport ?? '1600x1000').split('x').map(Number);
  // --scale is the screen's pixel density: 2 gives crisp screenshots; 1 is an ordinary screen, and what BDD runs at
  const context = await browser.newContext({viewport: {width: vw, height: vh},
    deviceScaleFactor: Number(opts.scale ?? 2)});
  await context.addCookies([{name: 'auth', value: token, url: webRoot}]);
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error')
      console.error('console.error:', m.text().slice(0, 500));
  });
  page.on('pageerror', (e) => console.error('pageerror:', String(e).slice(0, 500)));
  // shot(name, selector?) for the code, when --shots names a folder
  if (opts.shots) {
    fs.mkdirSync(opts.shots, {recursive: true});
    await page.exposeFunction('__harnessShot', async (name, selector) => {
      const target = path.join(opts.shots, `${String(name).replace(/[^\w.-]+/g, '-')}.png`);
      if (selector)
        await page.locator(selector).first().screenshot({path: target});
      else
        await page.screenshot({path: target});
      return target;
    });
  }
  await page.goto(`${webRoot}/oauth/`, {waitUntil: 'domcontentloaded'});
  await page.evaluate((t) => window.localStorage.setItem('auth', t), token);
  await page.goto(webRoot, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => window.grok?.shell != null && document.querySelector('.grok-preloader') == null,
    null, {timeout: 180000});
  // the shell finishes its first layout and package init a moment after grok appears
  await page.waitForTimeout(2000);
  const auditBody = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'probes', 'layout-audit.js'),
    'utf8');
  const result = await page.evaluate(`(async () => {
    const grok = window.grok, ui = window.ui, DG = window.DG;
    const arg = ${JSON.stringify(opts.arg ?? null)};
    const shot = (name, selector) => window.__harnessShot ? window.__harnessShot(name, selector ?? null) :
      Promise.resolve(null);
    const audit = (selector, max) => (async (arg) => { ${auditBody} })(JSON.stringify({selector, max: max ?? 10}));
    ${body}
  })()`);
  let tooltip;
  if (opts.hover) {
    // "<selector>@fx,fy;fx,fy;..." hovers each position in turn; the last one stays for --shot
    const [selector, at] = opts.hover.split('@');
    const target = page.locator(selector).first();
    const box = await target.boundingBox();
    if (!box)
      throw new Error(`--hover: nothing visible matches ${selector}`);
    tooltip = [];
    for (const pos of (at ?? '0.5,0.5').split(';')) {
      const [fx, fy] = pos.split(',').map(Number);
      await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy, {steps: 5});
      await page.waitForTimeout(Number(opts["hover-wait"] ?? 1500));
      const shown = await page.evaluate(() => [...document.querySelectorAll('.d4-tooltip')]
        .filter((e) => { // tooltips are position: fixed, so offsetParent is always null
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
        }).map((e) => e.innerText.slice(0, 300)));
      tooltip.push({at: pos, shown});
    }
  }
  // --after "<expression>": evaluated in the page after the hovers, e.g. a counter the code set up
  const after = opts.after ? await page.evaluate(`(async () => (${opts.after}))()`) : undefined;
  console.log(JSON.stringify(opts.hover || opts.after ? {result: result ?? null, tooltip, after} : result ?? null, null, 1));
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
