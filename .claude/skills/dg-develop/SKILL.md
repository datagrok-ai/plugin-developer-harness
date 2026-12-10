---
name: dg-develop
description: The build loop for a Datagrok plugin feature. Goes from a confirmed SPEC.md, through a reuse plan tried on the stand, to code built with decorators and u2, published in debug mode to the developer's stand, tested there (package tests, BDD, leaks, speed), reviewed in a fresh context, and reported. Use after dg-intake, or to continue work on a plugin.
---

# Develop

Before you start: `node scripts/setup.mjs status` shows public, help and a stand, and the plugin folder has a
`SPEC.md` the developer confirmed (otherwise run **dg-intake**). Work through the steps in order. Do not stop to
ask unless you are blocked on something only the developer can decide. Tell them briefly when a step is done.

## 1. Reuse plan

For every part of the spec, find what already does it ([docs/reuse.md](../../../docs/reuse.md)), and try it on
the stand with the spec's data (`scripts/stand-eval.mjs`). Write the reuse table into `SPEC.md`: part, what you
reuse, proof. For chemistry, sequences, HELM and curves, start from
[docs/domains/](../../../docs/domains/README.md) and its samples. Note how long the reused calls take: that tells
you what to cache.

## 2. The plugin

**New plugin.** In the workspace folder (`workspace/`, or `workspace` in `local/harness.json`):

```bash
grok create <Name> --test          # check the folder and package name it made: it lowercases all but the first letter
cd <folder> && npm install
npm install @datagrok-libraries/u2 [@datagrok-libraries/bio ...]
npm install -D @datagrok-libraries/bdd @playwright/test
git init                            # its own repository; commit only when the developer asks
```

Set `friendlyName` and `description` in `package.json`. List the plugins your tests need (Chem, Bio, ...) under
`grok.testDependencies`.

**Existing plugin.** Read its README, CLAUDE.md, `package.json` and `src/package.ts`. Run its tests once before
changing anything, so you know which failures were already there.

## 3. Implement

- Register functions, viewers and panels with decorators. Copy the canonical example of the kind
  ([docs/examples.md](../../../docs/examples.md)) and its recipe ([docs/recipes/](../../../docs/recipes/README.md)).
- Build UI with u2 (**dg-ui**). Make domain calls as the domain guides say.
- Never edit `src/package.g.ts`: the build regenerates it.
- Keep `NOTES.md` in the plugin: decisions, the traps you hit, what you measured.
- Follow `public/.claude/rules/code-style.md`: minimal code, reuse, no speculative helpers.

## 4. Build and publish

```bash
npm run build                      # must end clean: fix every TypeScript error and every grok check warning
grok publish <alias>               # debug mode, the developer's stand, always named
```

## 5. Look at it

Open it on the stand the way a user would, with a `scripts/stand-eval.mjs` probe:
- open the sample table;
- add the viewer, or click the value, or run the command;
- go through the spec's behaviors (`df.currentRowIdx = 3`, `df.selection.set(i, true)`, ...);
- `--shot`, then Read the screenshot.

Check what the spec says against what you see. Check the layout too: nothing cut off, overlapping or misaligned.

## 6. Test

Run **dg-test**: package tests for the logic, BDD features for the spec's scenarios, and the leak and speed checks.
All must pass on the stand.

## 7. Review

Run **dg-review**. Fix what it finds, then go back to step 4 for anything that changed.

## 8. Report

Tell the developer:
- what was built and where;
- the reuse table;
- the tests run on `<alias>`, with their results;
- the screenshot paths;
- the leak and speed numbers;
- what is left or limited.

Releasing is their decision:
- bump `version` in `package.json` and add a `CHANGELOG.md` entry;
- then `grok publish <alias> --release`.

Never release on your own.
