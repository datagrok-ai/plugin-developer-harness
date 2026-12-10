---
name: dg-refresh-harness
description: For the Datagrok team only. Bring the plugin developer harness up to date with what changed in core, private, public and help since the last refresh. Read the changes, update the docs and samples, check every claim on a stand, and open a PR. Needs clones of core and private, which outside developers do not have.
---

# Refresh the harness

Read [maintainers/README.md](../../../maintainers/README.md) first: its rules decide what may be written
here. This harness is public. Nothing from private or core goes into it except the public surface:
function names, parameters, behaviors, rules of use.

## 1. Inputs

- Ask for the paths of the core and private clones, if `local/harness.json` has no `core` and `private`.
  Bring all four repositories to the latest master: `git -C <repo> pull --ff-only` on a clean master.
  Otherwise fetch and read `origin/master`.
- The stand: one that runs current master with current plugins (`node scripts/stand.mjs check <alias>`).
- [maintainers/sources.json](../../../maintainers/sources.json): which sources each document summarizes,
  and the commit it was last checked against, per repository.

## 2. What changed

For each document in sources.json and each of its repositories:

```bash
git -C <repo> log --oneline <lastChecked>..origin/master -- <its source paths>
git -C <repo> diff <lastChecked>..origin/master --stat -- <its source paths>
```

Look hardest at:
- **Plugin APIs.** Diffs of `src/package.g.ts` and `src/package-api.ts` in Chem, Bio, Helm, Peptides and
  SequenceTranslator: added, removed or renamed functions, and changed parameters. Read their CHANGELOGs.
- **Rules.** `public/libraries/u2/AGENTS.md` and its rules, `public/libraries/bdd/README.md` and `CLAUDE.md`,
  the `grok` CLI's CHANGELOG (`public/tools/CHANGELOG.md`), and Chem's chemical engine notes.
- **Public's agent material.** New or changed skills in `public/.claude/skills/` (update
  `scripts/public-skills.json`), `public/.claude/rules/`, and `public/CLAUDE.md`.
- **help/develop.** Pages added, moved or removed.
- **Plugins moving between public and private** (`git log --diff-filter=D` / `--diff-filter=A` on
  `packages/*/package.json`): a plugin that went private needs a domain page.

## 3. Update

- Change each document where a claim no longer holds or something new matters to plugin developers.
  Keep each document's shape and voice; do not grow it with things public or help already explain.
- Domain pages (`docs/domains/*.md`) describe how to use the plugin from outside. When a function changed,
  update or add its ApiSamples sample in public (`packages/ApiSamples/scripts/domains/<area>/`). Do that on
  a public branch with its own PR.
- New skill or document? Add it to the map in CLAUDE.md and to sources.json.

## 4. Check

```bash
node scripts/setup.mjs pull && node scripts/check-refs.mjs
```

- Run the domain samples on the stand. ApiSamples' package tests run each script, so run them filtered to
  `domains` (see docs/testing.md).
- Probe any changed claim with `scripts/stand-eval.mjs` and keep the result for the PR.
- After a large change, run the trial ([maintainers/trial/](../../../maintainers/trial/README.md)) and read the
  reviewer's harness section.

## 5. Finish

Update `lastChecked` in sources.json to the commits you read. Open a PR for the harness with:
- what changed in the platform;
- what changed here;
- how each changed claim was checked.

Link the public PR with the samples, if there is one.
