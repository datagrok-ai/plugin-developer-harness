#!/usr/bin/env node
// Checks that the harness points at things that exist: every `public/...` and `help/...` path in its
// Markdown and JSON (resolved through the public/ and help/ links), and every relative Markdown link.
// Prints the broken ones and exits 1 if there are any. Run it after pulling the clones and after
// editing docs; the maintainers' refresh runs it too.
//
//   node scripts/check-refs.mjs [--quiet] [--master]
//
// Paths that exist in the clone but not on its origin/master (a branch the clone follows) are listed when a clone
// is on another branch; --master makes them errors.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'public', 'help', 'workspace', 'local', '.git']);
const quiet = process.argv.includes('--quiet');
const strict = process.argv.includes('--master');
const branchOf = (repo) => {
  try {
    return execFileSync('git', ['-C', path.join(root, repo), 'rev-parse', '--abbrev-ref', 'HEAD'], {encoding: 'utf8'}).trim();
  } catch {
    return 'master';
  }
};
const offBranch = ['public', 'help'].filter((r) => fs.existsSync(path.join(root, r)) && branchOf(r) !== 'master');
// a clone on another branch: list what master lacks too, as a note (an error with --master)
const onMaster = strict || offBranch.length > 0;
const offMaster = [];

function* files(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (SKIP.has(entry.name) && dir === root)
      continue;
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink())
      continue; // linked public skills are checked in public itself
    if (entry.isDirectory())
      yield* files(full);
    else if (/\.(md|json)$/.test(entry.name) && entry.name !== 'package-lock.json')
      yield full;
  }
}

for (const name of ['public', 'help']) {
  if (!fs.existsSync(path.join(root, name))) {
    console.error(`${name}/ is not linked: run node scripts/setup.mjs status`);
    process.exit(2);
  }
}

// A repo path: public/... or help/..., up to a character that cannot be part of it. A trailing
// :123, :12-40 or #L12 is a line reference and is dropped.
const REPO_PATH = /(?<![\w./-])((?:public|help)\/[\w@.+\-/*]*[\w*/])(?::\d+(?:-\d+)?|#L\d+(?:-L\d+)?)?/g;
const MD_LINK = /\]\(([^)\s]+)\)/g;
const broken = [];
let checked = 0;

for (const file of files(root)) {
  const text = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, file);
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(REPO_PATH)) {
      const ref = m[1].replace(/\/$/, '');
      if (ref.includes('*') || ref.includes('<') || /^(public|help)\/?$/.test(ref))
        continue;
      checked++;
      if (!fs.existsSync(path.join(root, ref)))
        broken.push(`${rel}:${i + 1}  ${ref}`);
      else if (onMaster) {
        const [repo, ...rest] = ref.split('/');
        try {
          execFileSync('git', ['-C', path.join(root, repo), 'cat-file', '-e', `origin/master:${rest.join('/')}`],
            {stdio: 'ignore'});
        } catch {
          offMaster.push(`${rel}:${i + 1}  ${ref}`);
        }
      }
    }
    if (!file.endsWith('.md'))
      return;
    for (const m of line.matchAll(MD_LINK)) {
      const target = m[1].split('#')[0];
      if (!target || /^[a-z]+:/i.test(target))
        continue;
      checked++;
      if (!fs.existsSync(path.resolve(path.dirname(file), target)))
        broken.push(`${rel}:${i + 1}  link ${target}`);
    }
  });
}

if (!quiet || broken.length)
  console.log(`${checked} references checked, ${broken.length} broken`);
for (const b of broken)
  console.log('  ' + b);
if (onMaster) {
  if (offBranch.length && !strict)
    console.log(`note: ${offBranch.map((r) => `${r} is on ${branchOf(r)}`).join(', ')}, not master`);
  console.log(`${offMaster.length} exist only off origin/master${strict ? '' : ' (an error with --master)'}`);
  for (const b of offMaster)
    console.log('  ' + b);
}
process.exit(broken.length || (strict && offMaster.length) ? 1 : 0);
