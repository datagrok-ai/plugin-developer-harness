#!/usr/bin/env node
// PreToolUse hook for Write and Edit: generated files (*.g.ts, *.api.g.ts) are rebuilt by `grok api` and the build,
// and the public and help clones are read-only references for plugin work.
import fs from 'node:fs';
import path from 'node:path';

let input = '';
for await (const chunk of process.stdin)
  input += chunk;
const file = JSON.parse(input || '{}')?.tool_input?.file_path;
if (!file)
  process.exit(0);

function deny(reason) {
  console.log(JSON.stringify({hookSpecificOutput: {hookEventName: 'PreToolUse', permissionDecision: 'deny',
    permissionDecisionReason: reason}}));
  process.exit(0);
}

if (/\.(api\.)?g\.ts$/.test(file))
  deny('This file is generated: run the build (or `grok api`) instead of editing it.');

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
// the real path of `p`, resolving links through its nearest existing ancestor (a new file's folder may not exist yet)
function real(p) {
  let dir = path.resolve(p);
  const rest = [];
  while (!fs.existsSync(dir) && path.dirname(dir) !== dir) {
    rest.unshift(path.basename(dir));
    dir = path.dirname(dir);
  }
  return path.join(fs.realpathSync(dir), ...rest);
}
const target = real(path.resolve(root, file));
for (const name of ['public', 'help']) {
  const clone = path.join(root, name);
  if (!fs.existsSync(clone))
    continue;
  const base = real(clone);
  if (target === base || target.startsWith(base + path.sep))
    deny(`${name}/ is the developer's clone, a read-only reference for plugin work. Change your plugin instead; ` +
      'if public or help itself has a bug, tell the developer.');
}
