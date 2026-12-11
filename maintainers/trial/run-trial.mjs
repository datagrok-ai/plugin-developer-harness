#!/usr/bin/env node
// An acceptance trial of the harness: three fresh Claude Code agents with no memory, no user settings
// and no MCP servers.
//   - developer: plays an outside developer with no clones of public or help. It asks for a
//     feature and answers the harness agent's questions. It never writes code.
//   - harness: works in a fresh clone of this harness, exactly as an outside developer's agent would.
//     Everything it asks goes to the developer agent.
//   - reviewer: judges the result against the feature's acceptance criteria, which the other two never see.
//
// Every shell command of the agents runs with HOME set to a sandbox home. That home's ~/.grok/config.yaml
// holds the one stand the trial may use, so no other server is reachable through grok. Claude itself
// keeps the real login (its keychain item is shared, so token refreshes stay safe).
// On macOS every agent also runs under sandbox-exec: it cannot read the maintainer's own checkouts, notes or
// memory (Desktop, Documents, Downloads, ~/.grok, other Claude projects, ...; add more with --deny), so the
// "developer without clones" is real. Elsewhere there is no such isolation: run the trial in a container.
//
//   node maintainers/trial/run-trial.mjs --feature maintainers/trial/features/helm-viewer.md --stand <alias>
//        --out <empty dir> [--harness <git url or dir>] [--claude <binary>] [--rounds 40]
//        [--turn-timeout-min 180] [--fix-rounds 1] [--env NAME=value,NAME=value] [--deny <dir>,<dir>] [--no-sandbox]
//        [--reuse] [--browsers <dir>]
//
// Put --out outside Desktop, Documents and Downloads (e.g. ~/harness-trials/<name>): on macOS anything the agents
// start in those folders asks for permission in a dialog. --browsers (default: next to --out) is the Playwright
// browser cache the trials share.
//
// --reuse: --out is an earlier trial's folder. Its sandbox, clones and plugins stay; its harness clone is updated
// to the latest; new agents get the new feature (an extension of what was built). Transcript and reviews are
// named after the feature.
//
// --env sets variables in the agents' shells, e.g. HARNESS_PUBLIC_BRANCH=<branch> to test the harness against
// unmerged changes in public.
//
// Output in --out: transcript.md (every message), review.md, logs/*.json (raw agent results).

import {execFileSync, spawn} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import yaml from 'js-yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opts = {rounds: 40, 'turn-timeout-min': 180, 'fix-rounds': 1,
  harness: path.resolve(here, '..', '..'), claude: process.env.CLAUDE_BIN ?? 'claude'};
for (let i = 0; i < argv.length; i++)
  if (argv[i].startsWith('--'))
    opts[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i];
const reuse = Boolean(opts.reuse);
for (const required of ['feature', 'stand', 'out'])
  if (!opts[required]) {
    console.error(`--${required} is required`);
    process.exit(2);
  }

// the agents' binary: fail now, not after the sandbox is built, when it cannot be run
try {
  execFileSync(opts.claude, ['--version'], {stdio: 'ignore'});
} catch {
  console.error(`cannot run "${opts.claude}": put claude on the PATH, or pass --claude <path> (or set CLAUDE_BIN)`);
  process.exit(2);
}

const out = path.resolve(opts.out);
const home = path.join(out, 'home');
const devDir = path.join(out, 'developer');
const workDir = path.join(out, 'work');
const logs = path.join(out, 'logs');
for (const d of [out, home, devDir, workDir, logs])
  fs.mkdirSync(d, {recursive: true});

// --- the feature: the developer's brief and the acceptance criteria, split at "## Acceptance criteria"
const featureText = fs.readFileSync(opts.feature, 'utf8');
const [brief, criteria = ''] = featureText.split(/^## Acceptance criteria\s*$/m);

// --- the sandbox home: one stand only
const realGrok = yaml.load(fs.readFileSync(path.join(os.homedir(), '.grok', 'config.yaml'), 'utf8'));
const server = realGrok?.servers?.[opts.stand];
if (!server) {
  console.error(`no stand "${opts.stand}" in ~/.grok/config.yaml`);
  process.exit(2);
}
fs.mkdirSync(path.join(home, '.grok', 'keys'), {recursive: true});
const sandboxServer = {...server};
if (server.keyFile && fs.existsSync(server.keyFile)) {
  sandboxServer.keyFile = path.join(home, '.grok', 'keys', path.basename(server.keyFile));
  fs.copyFileSync(server.keyFile, sandboxServer.keyFile);
}
fs.writeFileSync(path.join(home, '.grok', 'config.yaml'),
  yaml.dump({servers: {[opts.stand]: sandboxServer}, default: opts.stand}), {mode: 0o600});

const realHome = os.homedir();
const browsersDir = path.resolve(opts.browsers && opts.browsers !== true ? opts.browsers :
  path.join(path.dirname(out), '.playwright-browsers'));
fs.mkdirSync(browsersDir, {recursive: true});
if (process.platform === 'darwin' && /^\/Users\/[^/]+\/(Desktop|Documents|Downloads)\//.test(out + '/'))
  console.error('Warning: --out is in a folder macOS protects (Desktop, Documents, Downloads): every new browser and ' +
    'tool the agents start there asks for permission in a dialog. Put trials elsewhere, e.g. ~/harness-trials/<name>.');
const envFile = path.join(out, 'env.sh');
const keep = (name, value) => value ? `export ${name}=${JSON.stringify(value)}\n` : '';
fs.writeFileSync(envFile,
  `export HOME=${JSON.stringify(home)}\n` +
  // npm's cache only adds content, so it is shared. Playwright's is not: its install deletes the browsers of
  // installations it cannot see (the sandbox hides them). So the trials share one cache of their own, next to the
  // trial folders, never the maintainer's.
  keep('npm_config_cache', path.join(realHome, '.npm')) +
  keep('PLAYWRIGHT_BROWSERS_PATH', browsersDir) +
  keep('PUPPETEER_SKIP_DOWNLOAD', process.env.PUPPETEER_SKIP_DOWNLOAD) +
  keep('PUPPETEER_EXECUTABLE_PATH', process.env.PUPPETEER_EXECUTABLE_PATH) +
  'export GIT_TERMINAL_PROMPT=0\n' +
  String(opts.env && opts.env !== true ? opts.env : '').split(',').filter((e) => e.includes('='))
    .map((e) => keep(e.slice(0, e.indexOf('=')), e.slice(e.indexOf('=') + 1))).join(''));

// Under sandbox-exec, Chrome's own sandbox cannot start: Playwright turns it off by default, Puppeteer (grok test)
// does not, so grok test gets a Chrome launched with --no-sandbox
if (process.platform === 'darwin' && !opts['no-sandbox']) {
  const wrapper = path.join(home, 'bin', 'chrome-for-puppeteer');
  fs.mkdirSync(path.dirname(wrapper), {recursive: true});
  const chrome = 'chromium-*/chrome-mac*/"Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"';
  fs.writeFileSync(wrapper, `#!/bin/bash
for c in "$PLAYWRIGHT_BROWSERS_PATH"/${chrome} "$HOME"/Library/Caches/ms-playwright/${chrome} "$REAL_HOME"/Library/Caches/ms-playwright/${chrome}; do
  [ -x "$c" ] && exec "$c" --no-sandbox "$@"
done
echo "no Chromium found: run npx playwright install chromium" >&2; exit 1
`, {mode: 0o755});
  fs.appendFileSync(envFile, `export REAL_HOME=${JSON.stringify(realHome)}\nexport PUPPETEER_EXECUTABLE_PATH=${JSON.stringify(wrapper)}\n`);
}

// --- a fresh clone of the harness, as an outside developer gets it (the trial's own folder removed)
const harnessDir = path.join(workDir, 'plugin-developer-harness');
if (!fs.existsSync(harnessDir))
  execFileSync('git', ['clone', '--quiet', opts.harness, harnessDir], {stdio: 'inherit'});
else if (reuse) {
  // the developer updates their harness before the next task
  execFileSync('git', ['-C', harnessDir, 'checkout', '--quiet', '--', '.'], {stdio: 'inherit'});
  execFileSync('git', ['-C', harnessDir, 'pull', '--quiet', '--ff-only'], {stdio: 'inherit'});
}
fs.rmSync(path.join(harnessDir, 'maintainers', 'trial'), {recursive: true, force: true});

// --- the read sandbox (macOS): deny what a fresh developer would not have, allow the trial's own folder
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const slug = (p) => p.replace(/[^a-zA-Z0-9]/g, '-');
let sandboxProfile = null;
if (process.platform === 'darwin' && !opts['no-sandbox']) {
  const h = realHome;
  const tmp = `/private/tmp/claude-${process.getuid()}`;
  // Claude opens its temp root itself: deny the other projects' folders in it, not the root
  const otherTmp = fs.existsSync(tmp) ? fs.readdirSync(tmp).filter((d) => !d.startsWith(slug(out)))
    .map((d) => path.join(tmp, d)) : [];
  const denied = [`${h}/Desktop`, `${h}/Documents`, `${h}/Downloads`, `${h}/.Trash`, `${h}/.grok`, `${h}/.grok-core`, `${h}/.codex`,
    `${h}/.copilot`, `${h}/.ssh`, `${h}/.claude/projects`, ...otherTmp,
    ...String(opts.deny && opts.deny !== true ? opts.deny : '').split(',').filter((d) => d).map((d) => path.resolve(d))];
  const files = [`${h}/.npmrc`, `${h}/.zsh_history`, `${h}/.bash_history`];
  sandboxProfile = path.join(out, 'sandbox.sb');
  fs.writeFileSync(sandboxProfile, `(version 1)
(allow default)
(deny file-read-data file-write*
${denied.map((d) => `  (subpath ${JSON.stringify(d)})`).join('\n')}
${files.map((f) => `  (literal ${JSON.stringify(f)})`).join('\n')})
(allow file-read-data file-write*
  (subpath ${JSON.stringify(out)})
  (subpath ${JSON.stringify(browsersDir)})
  (regex #"^${escapeRe(`${h}/.claude/projects/${slug(out)}`)}")
  (regex #"^${escapeRe(`${tmp}/${slug(out)}`)}"))
`);
} else if (!opts['no-sandbox'])
  console.error('No read sandbox on this system: the agents can read the whole disk. Run the trial in a container.');

const featureSlug = path.basename(opts.feature, '.md');
const transcript = path.join(out, reuse ? `transcript-${featureSlug}.md` : 'transcript.md');
const reviewPath = (label) => path.join(out, `${reuse ? featureSlug + '-' : ''}${label}.md`);
const log = (who, text) => fs.appendFileSync(transcript, `\n## ${who} (${new Date().toISOString()})\n\n${text}\n`);

const DENY = ['AskUserQuestion', 'PushNotification', 'RemoteTrigger', 'CronCreate', 'CronDelete', 'ScheduleWakeup',
  'Artifact', 'ArtifactComments', 'ArtifactData', 'DesignSync', 'SendToProject', 'SendToProjectContext'];

function runAgent(name, cwd, sessionId, isFirst, prompt, appendSystem) {
  const args = ['-p', prompt, '--output-format', 'json', '--setting-sources', 'project,local', '--strict-mcp-config',
    '--permission-mode', 'bypassPermissions', '--disallowedTools', DENY.join(',')];
  args.push(...(isFirst ? ['--session-id', sessionId] : ['--resume', sessionId]));
  if (appendSystem && isFirst)
    args.push('--append-system-prompt', appendSystem);
  const started = Date.now();
  return new Promise((resolve) => {
    const [cmd, cmdArgs] = sandboxProfile ? ['sandbox-exec', ['-f', sandboxProfile, opts.claude, ...args]] :
      [opts.claude, args];
    const child = spawn(cmd, cmdArgs, {cwd, env: {...process.env, CLAUDE_ENV_FILE: envFile},
      stdio: ['ignore', 'pipe', 'pipe']});
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => stdout += d);
    child.stderr.on('data', (d) => stderr += d);
    const timer = setTimeout(() => child.kill('SIGTERM'), Number(opts['turn-timeout-min']) * 60000);
    child.on('close', (code) => {
      clearTimeout(timer);
      const file = path.join(logs, `${name}-${started}.json`);
      fs.writeFileSync(file, stdout + (stderr ? '\n--- stderr ---\n' + stderr : ''));
      let result;
      try {
        result = JSON.parse(stdout);
      } catch {
        result = {result: `(${name} ended without a result: exit ${code}; see ${file})`, is_error: true};
      }
      result.minutes = ((Date.now() - started) / 60000).toFixed(1);
      resolve(result);
    });
  });
}

const DEVELOPER_SYSTEM = fs.readFileSync(path.join(here, 'personas', 'developer.md'), 'utf8');
const REVIEWER_SYSTEM = fs.readFileSync(path.join(here, 'personas', 'reviewer.md'), 'utf8');
const HARNESS_NOTE = 'The developer you work for reaches you only through these messages: you cannot ask them with ' +
  'a question tool. They see only the LAST message of each of your turns, not your tool calls or earlier messages: ' +
  'put everything they need (questions, results, decisions) in that last message, then end your turn.';

const dev = {id: crypto.randomUUID(), first: true};
const harness = {id: crypto.randomUUID(), first: true};
let cost = 0;

async function developerSays(text) {
  const r = await runAgent('developer', devDir, dev.id, dev.first, text, DEVELOPER_SYSTEM);
  dev.first = false;
  cost += r.total_cost_usd ?? 0;
  log(`developer (${r.minutes} min)`, r.result);
  return r.result ?? '';
}

async function harnessSays(text) {
  const r = await runAgent('harness', harnessDir, harness.id, harness.first, text, HARNESS_NOTE);
  harness.first = false;
  cost += r.total_cost_usd ?? 0;
  log(`harness agent (${r.minutes} min, ${r.num_turns ?? '?'} turns)`, r.result);
  return r.result ?? '';
}

const END = /\[\[END\]\]/;
const BROKEN = /ended without a result/;
async function conversation(opening, rounds) {
  let toHarness = opening;
  for (let round = 0; round < rounds; round++) {
    const reply = await harnessSays(toHarness);
    if (BROKEN.test(reply) && BROKEN.test(toHarness))
      throw new Error(`the agents keep failing; see ${logs}`);
    const answer = await developerSays(`The agent replied:\n\n${reply}`);
    if (END.test(answer))
      return true;
    toHarness = answer;
  }
  return false;
}

fs.writeFileSync(transcript, `# Harness trial\n\nfeature: ${path.basename(opts.feature)}, stand: ${opts.stand}, ` +
  `started ${new Date().toISOString()}\n`);
const opening0 = await developerSays(`Your brief:\n\n${brief}\n\nWrite your first message to the agent: ask for the ` +
  'feature in your own words, the way you would type it to a coding agent. Only the message, nothing else.');
if (BROKEN.test(opening0)) {
  console.error(`the developer agent failed to start; see ${logs}`);
  process.exit(1);
}
const opening = opening0;
const finished = await conversation(opening, Number(opts.rounds));
log('trial', finished ? 'the developer ended the conversation' : 'stopped at the round limit');

async function review(label) {
  const reviewer = {id: crypto.randomUUID()};
  const prompt = `The developer's brief:\n\n${brief}\n\n## Acceptance criteria\n${criteria}\n\n` +
    `The harness agent worked in ${harnessDir}; its plugin is under ${path.join(harnessDir, 'workspace')} ` +
    `(or where ${path.join(harnessDir, 'local', 'harness.json')} says). The stand is "${opts.stand}". ` +
    `The conversation is in ${transcript}. Write your review to ${reviewPath(label)} and end ` +
    'your reply with the verdict line.';
  const r = await runAgent('reviewer', harnessDir, reviewer.id, true, prompt, REVIEWER_SYSTEM);
  cost += r.total_cost_usd ?? 0;
  log(`reviewer (${r.minutes} min)`, r.result);
  return r.result ?? '';
}

let verdict = await review('review');
for (let fix = 0; fix < Number(opts['fix-rounds']) && !/VERDICT: ACCEPT/.test(verdict); fix++) {
  const last = reviewPath(fix === 0 ? 'review' : `review-${fix + 1}`);
  const reviewText = fs.existsSync(last) ? fs.readFileSync(last, 'utf8') : verdict;
  await conversation(`A reviewer looked at the work. Fix what it found, test again, and report:\n\n${reviewText}`, 10);
  verdict = await review(`review-${fix + 2}`);
}
// rule 9: the agent changes the harness only when asked. List what it changed, for the maintainers to read.
const harnessEdits = execFileSync('git', ['-C', harnessDir, 'status', '--porcelain', '--untracked-files=all'],
  {encoding: 'utf8'}).split('\n').filter((l) => l.trim() && !/ maintainers\/trial\//.test(l));
if (harnessEdits.length)
  log('trial', `the harness agent changed harness files (rule 9 allows it only when asked):\n${harnessEdits.join('\n')}`);
log('trial', `done; total cost $${cost.toFixed(2)}`);
console.log(JSON.stringify({out, finished, verdict: verdict.split('\n').filter((l) => /VERDICT/.test(l)).pop() ?? null,
  cost: Number(cost.toFixed(2))}, null, 2));
