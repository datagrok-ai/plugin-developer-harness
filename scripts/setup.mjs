#!/usr/bin/env node
// Sets up and checks the harness: where the public and help clones are, the links to them, the
// public skills linked into .claude/skills, and the tools. Everything it learns goes to
// local/harness.json (not committed). Prints JSON, so an agent can read the result.
//
//   node scripts/setup.mjs status                      what is set up, what is missing
//   node scripts/setup.mjs link --public <dir> --help <dir>
//                                                      use existing clones (either flag alone works)
//   node scripts/setup.mjs clone --into <dir> [--depth 1] [--only public|help]
//                                                      clone what is missing into <dir>, then link
//   node scripts/setup.mjs pull                        bring the harness itself and both clones to their latest version
//   node scripts/setup.mjs set --stand <alias> [--workspace <dir>]
//   node scripts/setup.mjs skills                      link the public skills listed in scripts/public-skills.json
//   node scripts/setup.mjs attach --project <dir>      use the harness from a project of your own: a link to the
//                                                      harness, an import in the project's CLAUDE.md, the skills
//   node scripts/setup.mjs attach --user               the same for every project of this user (~/.claude)
//   node scripts/setup.mjs detach --project <dir> | --user

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localDir = path.join(root, 'local');
const configPath = path.join(localDir, 'harness.json');
const REPOS = {
  public: {url: 'https://github.com/datagrok-ai/public.git', marker: 'js-api/package.json'},
  help: {url: 'https://github.com/datagrok-ai/help.git', marker: 'develop'},
};
// The branch each clone follows: master, unless HARNESS_PUBLIC_BRANCH / HARNESS_HELP_BRANCH name another
// (for testing the harness against unmerged changes).
const branchOf = (name) => process.env[`HARNESS_${name.toUpperCase()}_BRANCH`] || 'master';

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    return {};
  }
}

function writeConfig(config) {
  fs.mkdirSync(localDir, {recursive: true});
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n');
}

function args(list) {
  const out = {};
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith('--')) {
      const next = list[i + 1];
      out[list[i].slice(2)] = next === undefined || next.startsWith('--') ? true : (i++, next);
    }
  }
  return out;
}

function git(dir, ...gitArgs) {
  return execFileSync('git', ['-C', dir, ...gitArgs], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: {...process.env, GIT_TERMINAL_PROMPT: '0'}}).trim();
}

function tryRun(cmd, cmdArgs) {
  try {
    return execFileSync(cmd, cmdArgs, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32'}).trim();
  } catch {
    return null;
  }
}

function expand(dir) {
  return path.resolve(dir.startsWith('~') ? path.join(os.homedir(), dir.slice(1)) : dir);
}

/** Whether `dir` is a clone of `name`: a git work tree holding the repo's marker file. */
function isClone(name, dir) {
  if (!dir || !fs.existsSync(path.join(dir, REPOS[name].marker)))
    return false;
  try {
    git(dir, 'rev-parse', '--is-inside-work-tree');
    return true;
  } catch {
    return false;
  }
}

/** Points <root>/<name> at the clone: a symlink, or a junction on Windows (no admin needed). */
function linkRepo(name, target) {
  const link = path.join(root, name);
  try {
    const stat = fs.lstatSync(link);
    if (!stat.isSymbolicLink())
      throw new Error(`${link} exists and is not a link; move it away first`);
    fs.unlinkSync(link);
  } catch (e) {
    if (e.code !== 'ENOENT')
      throw e;
  }
  fs.symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
}

function repoState(name, dir) {
  if (!isClone(name, dir))
    return {ok: false, path: dir ?? null, problem: dir ? 'not a clone of ' + REPOS[name].url : 'not set'};
  const branch = git(dir, 'rev-parse', '--abbrev-ref', 'HEAD');
  const dirty = git(dir, 'status', '--porcelain', '--untracked-files=no') !== '';
  const head = git(dir, 'log', '-1', '--format=%h %cs %s');
  let linked = false;
  try {
    linked = fs.realpathSync(path.join(root, name)) === fs.realpathSync(dir);
  } catch {}
  const follows = branchOf(name);
  return {ok: true, path: dir, linked, branch, dirty, head,
    ...(follows !== 'master' ? {note: `follows ${follows}, not master (HARNESS_${name.toUpperCase()}_BRANCH): tell the developer; paths the docs cite may exist only there (check-refs.mjs --master lists them)`} : {})};
}

// The harness itself, fast-forwarded to the branch it tracks (main for a plain clone). Left alone when it has local
// changes or tracks nothing; `reload` tells the agent to read CLAUDE.md and the skills again.
function pullHarness() {
  let branch, upstream;
  try {
    branch = git(root, 'rev-parse', '--abbrev-ref', 'HEAD');
    upstream = git(root, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}');
  } catch {
    return {pulled: false, problem: 'the harness is not a git clone that tracks a remote branch: update it as you got it'};
  }
  const [remote, ...rest] = upstream.split('/');
  try {
    git(root, 'fetch', remote, rest.join('/'));
  } catch (e) {
    return {branch, pulled: false, problem: `could not fetch ${upstream}: ${String(e.message).split('\n')[0]}`};
  }
  const behind = Number(git(root, 'rev-list', '--count', `HEAD..${upstream}`));
  if (behind === 0)
    return {branch, pulled: `already at ${upstream}`};
  if (git(root, 'status', '--porcelain', '--untracked-files=no') !== '')
    return {branch, behind, pulled: false, problem: 'the harness has local changes: not pulled; tell the developer'};
  try {
    git(root, 'merge', '--ff-only', upstream);
  } catch (e) {
    return {branch, behind, pulled: false, problem: `could not fast-forward: ${String(e.message).split('\n')[1] ?? e.message}`};
  }
  return {branch, pulled: `${behind} new commits`, head: git(root, 'log', '-1', '--format=%h %cs %s'),
    reload: 'the harness changed: read CLAUDE.md and the skills you use again before going on'};
}

function pull(name, dir) {
  const state = repoState(name, dir);
  if (!state.ok)
    return state;
  const branch = branchOf(name);
  git(dir, 'fetch', 'origin', branch);
  const behind = Number(git(dir, 'rev-list', '--count', `HEAD..origin/${branch}`));
  if (behind === 0)
    return {...state, pulled: `already at origin/${branch}`};
  if (state.branch !== branch || state.dirty)
    return {...state, behind, pulled: false,
      problem: `on ${state.branch}${state.dirty ? ' with local changes' : ''}: not pulled; ask the developer`};
  git(dir, 'merge', '--ff-only', `origin/${branch}`);
  return {...repoState(name, dir), pulled: `${behind} new commits`};
}

function linkSkills() {
  const list = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'public-skills.json'), 'utf8'));
  const skillsDir = path.join(root, '.claude', 'skills');
  const linked = [];
  const missing = [];
  for (const {name} of list.skills) {
    const target = path.join(root, 'public', '.claude', 'skills', name);
    if (!fs.existsSync(path.join(target, 'SKILL.md'))) {
      missing.push(name);
      continue;
    }
    const link = path.join(skillsDir, name);
    try {
      fs.unlinkSync(link);
    } catch {}
    // relative on macOS and Linux, so the link survives moving the harness folder
    fs.symlinkSync(process.platform === 'win32' ? target : path.relative(skillsDir, target), link,
      process.platform === 'win32' ? 'junction' : 'dir');
    linked.push(name);
  }
  return {linked, missing};
}

const MARK_START = '<!-- datagrok-plugin-harness -->';
const MARK_END = '<!-- /datagrok-plugin-harness -->';

/** The skill folders to expose: the harness's own (dg-*) and the linked public ones. */
function skillDirs() {
  const dir = path.join(root, '.claude', 'skills');
  return fs.readdirSync(dir, {withFileTypes: true}).filter((e) => !e.name.startsWith('.'))
    .map((e) => ({name: e.name, target: fs.realpathSync(path.join(dir, e.name))}))
    .filter((e) => fs.existsSync(path.join(e.target, 'SKILL.md')));
}

function writeBlock(file, block) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const re = new RegExp(`\\n?${MARK_START}[\\s\\S]*?${MARK_END}\\n?`);
  const rest = text.replace(re, '\n').trimEnd();
  if (!block && !rest) {
    fs.rmSync(file, {force: true}); // attach made it: nothing of the project's is in it
    return;
  }
  fs.writeFileSync(file, block ? `${rest ? rest + '\n\n' : ''}${MARK_START}\n${block}\n${MARK_END}\n` : rest + '\n');
}

function link(target, at) {
  try {
    fs.unlinkSync(at);
  } catch {}
  fs.symlinkSync(target, at, process.platform === 'win32' ? 'junction' : 'dir');
}

/** Makes the harness usable from a project (or from every project): Claude Code reads the project's CLAUDE.md and
 * .claude/skills, so the harness's CLAUDE.md is imported there and its skills are linked there. */
function attach(opts, remove = false) {
  const user = Boolean(opts.user);
  if (!user && typeof opts.project !== 'string')
    throw new Error('attach needs --project <dir> or --user');
  const base = user ? path.join(os.homedir(), '.claude') : expand(opts.project);
  const claudeMd = path.join(base, 'CLAUDE.md');
  const skills = path.join(base, user ? 'skills' : path.join('.claude', 'skills'));
  const harnessLink = user ? root : path.join(base, '.datagrok-harness');
  const done = {claudeMd, skills: [], harness: harnessLink};
  fs.mkdirSync(skills, {recursive: true});
  for (const {name, target} of skillDirs()) {
    const at = path.join(skills, name);
    if (remove) {
      try {
        if (fs.lstatSync(at).isSymbolicLink())
          fs.unlinkSync(at);
      } catch {}
    } else {
      if (fs.existsSync(at) && !fs.lstatSync(at).isSymbolicLink())
        continue; // the project's own skill of that name wins
      link(target, at);
      done.skills.push(name);
    }
  }
  if (!user) {
    if (remove) {
      try {
        fs.unlinkSync(harnessLink);
      } catch {}
    } else
      link(root, harnessLink);
    // the links are this machine's: keep them out of the project's git
    const ignore = path.join(base, '.gitignore');
    writeBlock(ignore, remove ? null : ['/.datagrok-harness', ...skillDirs().map((d) => `/.claude/skills/${d.name}`)].join('\n'));
  }
  const importPath = user ? root : '.datagrok-harness';
  writeBlock(claudeMd, remove ? null : [
    '# Datagrok plugin development',
    `This project uses the Datagrok plugin developer harness at \`${importPath}\` (the harness root): read and follow it.`,
    'Paths in the harness are relative to the harness root; run its scripts as `node <harness root>/scripts/...`.',
    `@${importPath}/CLAUDE.md`,
  ].join('\n'));
  const agents = path.join(base, 'AGENTS.md');
  if (!user && (remove ? fs.existsSync(agents) : true))
    writeBlock(agents, remove ? null : `Datagrok plugin development: read \`${importPath}/AGENTS.md\` and follow it.`);
  if (!remove && !user) {
    const config = readConfig();
    config.workspace ??= base;
    writeConfig(config);
  }
  return remove ? {detached: base} : done;
}

function tools() {
  const node = process.versions.node;
  const grok = tryRun('grok', ['--version']);
  const latestGrok = tryRun('npm', ['view', 'datagrok-tools', 'version']);
  let playwright = null;
  try {
    playwright = JSON.parse(fs.readFileSync(path.join(root, 'node_modules', 'playwright', 'package.json'), 'utf8')).version;
  } catch {}
  // the browser stand-eval and BDD runs use: Playwright's own, or a Chrome already installed
  let browser = null;
  try {
    const exe = createRequire(path.join(root, 'package.json'))('playwright').chromium.executablePath();
    browser = fs.existsSync(exe) ? exe : null;
  } catch {}
  const systemChrome = [process.env.DG_CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
    .find((p) => p && fs.existsSync(p)) ?? null;
  const problems = [];
  const notes = [];
  const [major, minor] = node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 12))
    problems.push(`node ${node} is too old: the grok CLI needs Node 22.12 or later`);
  if (!grok)
    problems.push('the grok CLI is missing: npm install -g datagrok-tools');
  else if (latestGrok && grok.split(/\s/).pop() !== latestGrok)
    notes.push(`grok ${grok} works; ${latestGrok} is the latest (npm install -g datagrok-tools@latest, if the developer wants it)`);
  if (!playwright)
    problems.push('the harness scripts need their packages: run npm ci in the harness folder');
  else if (!browser && !systemChrome)
    problems.push('no browser for stand-eval and BDD: npx playwright install chromium');
  else if (!browser)
    notes.push(`Playwright's browser is not installed; use the installed Chrome: DG_CHROME="${systemChrome}"`);
  return {node, git: tryRun('git', ['--version']), grok, latestGrok, playwright, browser, systemChrome, problems, notes};
}

function status() {
  const config = readConfig();
  return {
    config: configPath,
    public: repoState('public', config.public),
    help: repoState('help', config.help),
    stand: config.stand ?? null,
    workspace: config.workspace ?? null,
    tools: tools(),
  };
}

const [command = 'status', ...rest] = process.argv.slice(2);
const opts = args(rest);
let result;
try {
  if (command === 'status')
    result = status();
  else if (command === 'link') {
    const config = readConfig();
    for (const name of ['public', 'help']) {
      if (typeof opts[name] !== 'string')
        continue;
      const dir = expand(opts[name]);
      if (!isClone(name, dir))
        throw new Error(`${dir} is not a clone of ${REPOS[name].url} (no ${REPOS[name].marker})`);
      config[name] = dir;
      linkRepo(name, dir);
    }
    writeConfig(config);
    result = {...status(), skills: fs.existsSync(path.join(root, 'public')) ? linkSkills() : null};
  } else if (command === 'clone') {
    if (typeof opts.into !== 'string')
      throw new Error('clone needs --into <dir>');
    const into = expand(opts.into);
    fs.mkdirSync(into, {recursive: true});
    const config = readConfig();
    const names = opts.only ? [opts.only] : ['public', 'help'];
    for (const name of names) {
      if (isClone(name, config[name]))
        continue;
      const dir = path.join(into, name);
      if (!isClone(name, dir)) {
        const cloneArgs = ['clone', '--branch', branchOf(name)];
        cloneArgs.push(...(opts.depth ? ['--depth', String(opts.depth)] : ['--filter=blob:none']));
        execFileSync('git', [...cloneArgs, REPOS[name].url, dir], {stdio: 'inherit',
          env: {...process.env, GIT_TERMINAL_PROMPT: '0'}});
      }
      config[name] = dir;
      linkRepo(name, dir);
    }
    writeConfig(config);
    result = {...status(), skills: linkSkills()};
  } else if (command === 'pull') {
    const config = readConfig();
    result = {harness: pullHarness(), public: pull('public', config.public), help: pull('help', config.help)};
    config.pulledAt = new Date().toISOString();
    writeConfig(config);
  } else if (command === 'set') {
    const config = readConfig();
    if (typeof opts.stand === 'string')
      config.stand = opts.stand;
    if (typeof opts.workspace === 'string')
      config.workspace = expand(opts.workspace);
    writeConfig(config);
    result = status();
  } else if (command === 'skills')
    result = linkSkills();
  else if (command === 'attach')
    result = attach(opts);
  else if (command === 'detach')
    result = attach(opts, true);
  else
    throw new Error(`unknown command "${command}": status | link | clone | pull | set | skills | attach | detach`);
} catch (e) {
  console.log(JSON.stringify({error: e.message}, null, 2));
  process.exit(1);
}
console.log(JSON.stringify(result, null, 2));
