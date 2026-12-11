---
name: dg-develop
description: The build loop for a Datagrok plugin feature. Goes from a confirmed SPEC.md, through a reuse plan tried on the stand, to code built with decorators and u2, published in debug mode to the developer's stand, tested there (package tests, BDD, leaks, speed), reviewed in a fresh context, and reported. Use after dg-intake, or to continue work on a plugin.
---

# Develop

Before you start: `node scripts/setup.mjs status` shows public, help and a stand, and the plugin folder has a
`SPEC.md` the developer confirmed (otherwise run **dg-intake**). Work through the steps in order, unattended.
- **Do not stop to ask** what the spec, the harness or a recommended default settles. Decide, and add it to
  **Decisions** in `NOTES.md`: what you chose, the alternative, and why. When a later change replaces a decision,
  edit that entry; the list is what holds now, not a history.
- **Stop only at a checkpoint:** a change of scope, anything that alters or deletes the developer's data, anything
  that costs them (a global install, a release, a server setting), or being blocked on access only they can give.
  Ask in one message, with your recommendation, and wait.
- Review findings, failing tests and visual defects are yours to fix, not questions.

## 1. Reuse plan

For every part of the spec, find what already does it ([docs/reuse.md](../../../docs/reuse.md)), and try it on
the stand with the spec's data (`scripts/stand-eval.mjs`). Write the reuse table into `SPEC.md`: part, what you
reuse, proof. For chemistry, sequences, HELM and curves, start from
[docs/domains/](../../../docs/domains/README.md) and its samples. Note how long the reused calls take: that tells
you what to cache.

## 2. The plugin

**New plugin.** In the workspace folder (`workspace/`, or `workspace` in `local/harness.json`):

```bash
grok create <Name> --test          # runs npm install; the folder and server name lowercase all but the first letter
cd <folder>
npm uninstall cash-dom dayjs rxjs  # the platform serves them; the scaffold's copies make grok check warn
npm install @datagrok-libraries/u2 [@datagrok-libraries/bio ...]
npm install -D @datagrok-libraries/bdd @playwright/test && npx grok-bdd init   # never `grok-bdd link`
```

- **No git repository by default.** Most developers keep their plugins in a repository they already have. Create one
  for the plugin (`git init`) only if the developer asked for it at intake. Commit only when they ask.

- Set `friendlyName` and `description` in `package.json`. List the plugins your tests need (Chem, Bio, ...)
  under `grok.testDependencies`.
- The scaffold's `src/package.ts` uses comment annotations. Rewrite it in the decorator style
  ([docs/examples.md](../../../docs/examples.md)).
- Keep the scaffold's `src/package-test.ts`. Remove its `testNode` export if the plugin uses u2.
- Set `bdd/bdd.config.json` to `{"tiers": ["viewers"], "audits": {"leaks": "fail"}}`.

**Existing plugin.** Read its README, CLAUDE.md, `package.json` and `src/package.ts`. Run its tests once before
changing anything, so you know which failures were already there.

## 3. Implement

- Register functions, viewers and panels with decorators. Copy the canonical example of the kind
  ([docs/examples.md](../../../docs/examples.md)) and its recipe ([docs/recipes/](../../../docs/recipes/README.md)).
- Build UI with u2 (**dg-ui**). Make domain calls as the domain guides say.
- Never edit `src/package.g.ts`: the build regenerates it.
- Keep `NOTES.md` in the plugin: decisions, the traps you hit, what you measured, and an **Open requests** list.
  Every request the developer makes goes on it until it is done. Before you end a turn, check the list: every
  item is done (with its evidence) or still listed. The next session starts from it.
- Follow `public/.claude/rules/code-style.md`: minimal code, reuse, no speculative helpers.

## 4. Build and publish

```bash
npm run typecheck                  # the build does not type-check; fix every error
npm run build                      # must end clean: fix every grok check warning
grok publish <alias>               # debug mode, the developer's stand, always named
```

## 5. Look at it

Open it on the stand the way a user would, with a `scripts/stand-eval.mjs` probe:
- open the sample table;
- add the viewer, or click the value, or run the command;
- go through the spec's behaviors (`df.currentRowIdx = 3`, `df.selection.set(i, true)`, ...);
- `--shot`, then Read the screenshot.

Check what the spec says against what you see. Check the look as [docs/visual-check.md](../../../docs/visual-check.md)
says: every state, narrow and wide, icons, fit, alignment, measured with `scripts/probes/layout-audit.js`.

**The stand goes down** (502, login fails, files cannot be read): stop changing code you cannot test. Tell the
developer what is down and what you saw, and wait. Do not probe, stop or restart their server's processes unless they
ask you to; if they do and you cannot, give them the exact commands.

## 6. Test

Run **dg-test**: package tests for the logic, BDD features for the spec's scenarios, and the leak and speed checks.
All must pass on the stand.

## 7. Review

Run **dg-review**. Fix what it finds, then go back to step 4 for anything that changed.

## 8. Leave it documented

Following [docs/reference-plugin.md](../../../docs/reference-plugin.md), write or update:
- **`README.md`**, in Datagrid's shape: what it shows with every state and limit, interactions, a settings table
  (property, name in code, default and its rule), requirements;
- **`CLAUDE.md`** for the plugin: where things are, commands, platform traps (from `NOTES.md`);
- **`CHANGELOG.md`**.

Organize package tests and BDD features by the README's areas.

## 9. Report

Tell the developer:
- what was built and where;
- the **Decisions** you made on your own (from `NOTES.md`), so they can overturn any;
- the reuse table;
- the tests run on `<alias>`, with their results;
- the screenshot paths;
- the leak and speed numbers;
- what is left or limited;
- the **Harness feedback** from `NOTES.md`: what in the harness misled you or was missing.

Releasing is their decision:
- bump `version` in `package.json` and add a `CHANGELOG.md` entry;
- then `grok publish <alias> --release`.

Never release on your own.
