#!/usr/bin/env node
// Runs grok-bdd for a plugin against a stand: sets DATAGROK_URL to the stand's web root and DATAGROK_AUTH_TOKEN
// to a session token from `grok s token`, so the run logs in with the developer's own credentials and creates no
// extra account. Without these, grok-bdd assumes http://localhost:8888 and an alias named exactly "localhost".
//
//   node scripts/plugin-bdd.mjs <alias> <plugin folder> run [--reporter=list] [-g "<scenario>"] [generated/<folder>]
//   node scripts/plugin-bdd.mjs <alias> <plugin folder> compile | list-steps | lint
//
// `grok-bdd link` is refused: in a plugin installed from npm it breaks the library.

import {execFileSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import yaml from 'js-yaml';

const [alias, dir, command = 'run', ...rest] = process.argv.slice(2);
if (!alias || !dir || !fs.existsSync(path.join(dir, 'bdd'))) {
  console.error('usage: node scripts/plugin-bdd.mjs <alias> <plugin folder with bdd/> run|compile|list-steps|lint [args]' +
    '\n(no bdd/ yet? in the plugin: npm i -D @datagrok-libraries/bdd @playwright/test && npx grok-bdd init)');
  process.exit(2);
}
if (command === 'link') {
  console.error('grok-bdd link is for the Datagrok monorepo only: in an npm install it breaks the library.');
  process.exit(2);
}
const env = {...process.env};
if (['run', 'guide'].includes(command)) {
  const config = yaml.load(fs.readFileSync(path.join(os.homedir(), '.grok', 'config.yaml'), 'utf8'));
  const server = config?.servers?.[alias];
  if (!server) {
    console.error(`no alias "${alias}" in ~/.grok/config.yaml`);
    process.exit(2);
  }
  env.DATAGROK_URL = server.url.replace(/\/api\/?$/, '');
  env.DATAGROK_API_URL = server.url.replace(/\/$/, '');
  env.DATAGROK_AUTH_TOKEN = execFileSync('grok', ['s', 'token', '--host', alias], {encoding: 'utf8',
    shell: process.platform === 'win32'}).trim();
}
console.error(`npx grok-bdd ${[command, ...rest].join(' ')}   (in ${dir}${env.DATAGROK_URL ? `, ${env.DATAGROK_URL}` : ''})`);
const child = spawn('npx', ['grok-bdd', command, ...rest], {cwd: dir, env, stdio: 'inherit',
  shell: process.platform === 'win32'});
child.on('close', (code) => process.exit(code ?? 1));
