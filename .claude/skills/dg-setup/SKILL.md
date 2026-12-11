---
name: dg-setup
description: Set up the Datagrok plugin harness on this machine. Find or clone the public and help repositories, bring them to the latest master, check node, grok and Playwright, choose the stand (the Datagrok server to test on) and where plugins live. Use on the first session, whenever `node scripts/setup.mjs status` shows something missing, or when the developer wants another stand.
---

# Setup

Everything here is recorded in `local/harness.json` through `scripts/setup.mjs`. Do not write that file by hand.

## 1. Where things stand

```bash
node scripts/setup.mjs status
```

If it fails because packages are missing, run `npm ci` in this folder first (not `npm install`, which rewrites the
lock file). Read the JSON:
`public` and `help` (ok, path, branch, dirty), `stand`, `workspace`, and `tools.problems`.

## 2. The public and help clones

If both are `ok`, go to step 3. Otherwise look before you ask. A clone holds `js-api/package.json` (public)
or a `develop/` folder (help). Check the folder above this harness and the developer's usual source folders,
for example:

```bash
ls -d ../public ../help ../datagrok/public ../datagrok/help ~/src/public ~/projects/public 2>/dev/null
```

Then ask one question, with what you found as the options:

> Do you already have clones of datagrok-ai/public and datagrok-ai/help?
> - Yes, at `<found path>` (recommended if found)
> - No: clone them next to this harness into `<parent folder>` (recommended otherwise; about 1 GB, a few minutes)
> - Somewhere else (give the path)

- **Existing clones:** `node scripts/setup.mjs link --public <dir> --help <dir>`. Either flag alone works.
- **Clone them:** `node scripts/setup.mjs clone --into <dir>`. It makes partial clones: the full history, with
  file contents fetched as they are needed (say so; they are not full clones). Add `--depth 1` on a slow
  connection or a small disk.

Linking also links public's skills into `.claude/skills/`. Run `node scripts/setup.mjs skills` again after the
links change.

## 3. Latest versions

```bash
node scripts/setup.mjs pull
```

It brings the harness itself to the latest version of its branch, and public and help to the latest master. If
`harness.reload` is set, read `CLAUDE.md` and this skill again. A repository on another branch or with local
changes is left alone. Tell the developer it is behind and by how much, and go on.

## 4. Tools

Many developers already have every tool. Check first, with `node scripts/setup.mjs status` (its `tools` lists each
tool it found, with the version), and use what is there. Install only what `tools.problems` lists, and ask before
installing anything globally. Do not reinstall or upgrade a tool that works: a grok CLI behind the latest version is
listed under `tools.notes`, not as a problem.

- The grok CLI: `npm install -g datagrok-tools@latest` (`grok --version` to check). If it fails for lack of rights
  (EACCES), never use `sudo` yourself: give the developer the command to run in their terminal, and go on. One
  patch version behind is fine.
- The harness's own packages: `npm ci` here, only if `tools.playwright` is missing. The browser for stand-eval and BDD
  runs: `npx playwright install chromium`, only if `tools.browser` is missing. If `tools.systemChrome` names an
  installed Chrome, you can use it instead of downloading one: `DG_CHROME=<that path>` for stand-eval.

## 5. The stand

A *stand* is a Datagrok server the grok CLI knows by an alias in `~/.grok/config.yaml`.

```bash
node scripts/stand.mjs list
```

Ask which one to publish and test on: give the aliases and URLs as options (never the keys). Recommend
a local or development server over a shared production one. Do not pick grok's default for them. If the
list is empty, or their server is not in it, tell them to add it in their own terminal (it is interactive):

```bash
grok login https://their-server/     # registers a key pair; or:
grok config add --alias <name> --server https://their-server/api --key <developer key from their profile>
```

Then check it and save it:

```bash
node scripts/stand.mjs check <alias>       # login, and the versions of Chem, Bio, Helm, ... on the stand
node scripts/setup.mjs set --stand <alias>
```

If the work needs a plugin the stand lacks (Chem, Bio, Helm, Peptides, SequenceTranslator, Curves), say so.
Installing it is the server admin's call: `grok s packages install <Name> --host <alias>`.

## 6. Where plugins live

The default is `workspace/<PluginName>` in this folder. A plugin the developer already has elsewhere can be
linked in (`ln -s <dir> workspace/<Name>`; on Windows, `mklink /J workspace\<Name> <dir>`). Or record another
folder: `node scripts/setup.mjs set --workspace <dir>`.

## 7. Report

Tell the developer in a few lines: where the clones are and their master commit, the stand (alias, URL,
plugin versions that matter), and where plugins go. Then continue with what they asked for (usually
**dg-intake**).
