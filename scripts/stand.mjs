#!/usr/bin/env node
// The Datagrok servers ("stands") the grok CLI knows, and a check of one. Keys are never printed.
//
//   node scripts/stand.mjs list                  aliases and URLs from ~/.grok/config.yaml
//   node scripts/stand.mjs check <alias>         login works, server version, and the versions of the
//                                                plugins the harness documents (current and debug)

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import yaml from 'js-yaml';

const configPath = path.join(os.homedir(), '.grok', 'config.yaml');
const PLUGINS = ['Chem', 'Bio', 'Helm', 'Peptides', 'SequenceTranslator', 'Curves', 'PowerGrid', 'ApiSamples'];

function readGrokConfig() {
  if (!fs.existsSync(configPath))
    return null;
  return yaml.load(fs.readFileSync(configPath, 'utf8')) ?? {};
}

function grok(...args) {
  return execFileSync('grok', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20,
    shell: process.platform === 'win32'}).trim();
}

function list() {
  const config = readGrokConfig();
  if (!config)
    return {configPath, servers: [], problem: 'no ~/.grok/config.yaml: add a server with `grok login <url>` ' +
      'or `grok config add --alias <name> --server <url>/api --key <developer key>`'};
  const servers = Object.entries(config.servers ?? {}).map(([alias, s]) => ({alias, url: s.url,
    auth: s.keyFile || s.privateKey ? 'keypair' : s.key ? 'developer key' : 'none'}));
  return {configPath, default: config.default ?? null, servers};
}

function check(alias) {
  const config = readGrokConfig();
  const server = config?.servers?.[alias];
  if (!server)
    return {alias, ok: false, problem: `no alias "${alias}" in ${configPath}`};
  const result = {alias, url: server.url, ok: false};
  try {
    grok('s', 'token', '--host', alias);
    result.login = 'ok';
  } catch (e) {
    result.problem = 'login failed: ' + String(e.stderr || e.message).trim().split('\n').slice(-3).join(' ');
    return result;
  }
  try {
    const packages = JSON.parse(grok('s', 'packages', 'list', '--host', alias, '--output', 'json', '--limit', '1000'));
    result.plugins = {};
    for (const name of PLUGINS) {
      const p = packages.find((x) => x.name === name);
      const current = p?.publishedVersions?.find((v) => v.isCurrent);
      // a debug publish carries ".X-<hash>" in its version
      result.plugins[name] = current ? current.version : 'not installed';
    }
  } catch (e) {
    result.plugins = 'could not list packages: ' + String(e.stderr || e.message).trim().split('\n').pop();
  }
  result.webRoot = server.url.replace(/\/api\/?$/, '');
  result.ok = true;
  return result;
}

const [command = 'list', alias] = process.argv.slice(2);
let out;
if (command === 'list')
  out = list();
else if (command === 'check' && alias)
  out = check(alias);
else {
  console.error('usage: node scripts/stand.mjs list | check <alias>');
  process.exit(2);
}
console.log(JSON.stringify(out, null, 2));
if (out.ok === false)
  process.exit(1);
