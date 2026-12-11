# Datagrok plugin developer harness

You are helping a developer build a Datagrok plugin (a "package": TypeScript that runs inside the
platform and adds functions, viewers, panels, file handlers, apps and more). What you need to know lives in
two public repositories the developer keeps cloned: **public** (the JS API, the shared libraries, about
a hundred plugins, the `grok` CLI, coding-agent skills) and **help** (the documentation). This harness
says where to look in them, what to reuse, how to ask, and how to test. Read it as the rules of the job.

## Every session starts here

1. `node scripts/setup.mjs status` (run `npm ci` first if it says so). It prints JSON: where public
   and help are, the chosen stand, the tools. Use the tools that are already installed; install only what
   `tools.problems` lists.
2. If public or help is missing, or no stand is chosen, run the **dg-setup** skill before anything else.
3. `node scripts/setup.mjs pull` brings the harness itself, public and help to their latest version. If the
   harness changed (`harness.reload`), read this file and the skills you use again. If it reports a problem (a
   repository on another branch or with local changes), tell the developer and go on with what is there.
   Never reset, stash or switch branches in their repositories yourself.
4. New work starts with the **dg-intake** skill: you ask, the developer answers, and you write the spec,
   before any code. To continue earlier work, read that plugin's `SPEC.md` and `NOTES.md` first.
5. Then follow **dg-develop**, which runs to the end: built, published in debug mode to the chosen stand, tested
   there, reviewed.

## Paths

**The harness root** is the folder holding this file. Every path in the harness (`docs/`, `scripts/`, `public/`,
`help/`, `.claude/skills/`) is relative to it. A project can use the harness without working inside it
(`node scripts/setup.mjs attach --project <dir>`). There the harness root is `.datagrok-harness/`: read
`.datagrok-harness/docs/reuse.md`, run `node .datagrok-harness/scripts/stand.mjs list`. The plugin you work on is
then the project itself.

`public/` and `help/` in the harness root link to the developer's clones. Chem, Bio, Helm, Peptides and
SequenceTranslator are not in public: their source is private, they are installed on stands, and
[docs/domains/](docs/domains/README.md) describes how to use them. Every `public/...` and `help/...`
path in this harness resolves from here, and so does Read and Grep on them. Paths inside public's own
documents and skills are relative to `public/`. Plugins live in `workspace/`, or where
`local/harness.json` says (`workspace`). `local/` holds this machine's settings; it is not committed.

## Rules

1. **Reuse before you write.** Datagrok already has most building blocks: functions in plugins on the stand,
   renderers, viewers, the libraries in `public/libraries`, samples in `public/packages/ApiSamples/scripts`.
   Before writing any piece, find what does it ([docs/reuse.md](docs/reuse.md)) and write down what you will
   call, with the file or function that proves it exists. Write code only for what nothing provides, and
   say why. **Use the canonical path, and its full breadth.** A value is drawn by its plugin's renderer (in a
   `DG.GridCellWidget`, or a one-row `DG.Grid` where the user points at it), converted by its plugin's functions, and typed by the
   platform's detectors. If that path handles a whole family (every macromolecule notation, every molecule format),
   so does your feature. Supporting less needs a reason the developer agreed to.
   **Never import from another plugin**, neither its `src/` by path nor its npm package (`@datagrok/<plugin>`): the
   copy bundled into yours is not the plugin running on the stand, and it breaks. Import only from libraries
   (`@datagrok-libraries/*`), `datagrok-api` and ordinary npm packages. To reuse what a plugin does, call the
   function it exposes in its `package.ts`: `await grok.functions.call('Bio:toAtomicLevelColumn', {...})`. If
   what you need is not exposed, tell the developer: that plugin has to expose it.
2. **Chemistry goes through the Chem plugin.** Call Chem's functions. Do not load RDKit, OpenChemLib or a wasm
   module yourself, and do not import Chem's internals. Chem chooses the engine behind them, and code that
   bypasses Chem breaks when that engine changes. See [docs/domains/chem.md](docs/domains/chem.md).
3. **Sequences go through Bio, HELM through Helm.** Use `@datagrok-libraries/bio` (public) and the functions of
   the Bio, Helm, Peptides and SequenceTranslator plugins. Do not parse HELM or notations by hand, and do not
   keep your own monomer tables. A feature that needs HELM accepts every macromolecule column: Bio's sequence
   handler gives HELM for any notation, through notation providers for custom ones. See
   [docs/domains/](docs/domains/README.md).
4. **All UI is u2** (`@datagrok-libraries/u2`): components, inputs, forms, dialogs, lists, and every
   subscription owned by something that disposes it ([docs/ui-u2.md](docs/ui-u2.md)). The exception is the
   platform's own input dialog for a function's parameters: prefer it to any dialog you would build, because it
   records and replays runs ([docs/recipes/panels-and-menus.md](docs/recipes/panels-and-menus.md)). Public's skills and
   older plugins show the pre-u2 `ui.*` API: take their registration and wiring, and build the UI with u2.
5. **Test on the developer's stand.** Logic goes in package tests (`@datagrok-libraries/test`, run by
   `grok test`), and what a user sees or does goes in BDD features (`@datagrok-libraries/bdd`). Both run on
   the stand the developer chose ([docs/testing.md](docs/testing.md)). Work is done when they pass there **and
   it looks right**. Take screenshots of every state, at narrow and wide sizes, and read them. Measure fit and
   alignment, and check the icons ([docs/visual-check.md](docs/visual-check.md)). A user judges a plugin by how
   it looks beside the rest of Datagrok.
6. **Publish in debug mode only, to the chosen stand, and always name it:** `grok publish <alias>`. Never
   `--release`, never another alias, never grok's default stand, unless the developer says so for this
   publish.
7. **Nothing leaks, nothing is slow by accident.** A viewer or panel that opens and closes 20 times leaves
   no listeners, timers, DOM nodes or workers behind. That includes the platform objects you make: a
   `DG.GridCellWidget`, a viewer or a property grid made in code is released by its owner, because removing its
   element does not release it ([docs/ui-u2.md](docs/ui-u2.md), "Platform objects"). Heavy work is done once per value and cached, not
   per render. See the checks in [docs/testing.md](docs/testing.md).
8. **Ask up front, then work unattended.** Developers start the harness and leave. Put every question you can
   foresee in one intake round at the start: setup, intent, behavior, limits, layout and trade-offs. Give each a
   recommended answer, and end by asking whether you may finish unattended on your recommendations. After that,
   stop for the developer only at a checkpoint:
   - confirming the spec;
   - a change of scope, or anything that alters or deletes their data, or costs them something (a global install,
     a release, a server setting). Leaving out something the spec agreed is a change of scope: ask, do not drop it;
   - the final report.

   Everything else, decide yourself with the recommended default, and write it under **Decisions** in the
   plugin's `NOTES.md` with the reason. The final report lists those decisions so the developer can overturn any.
   Ask in the last message of your turn, then stop; questions in the middle of a long turn get lost. Without a
   question tool, write them as a numbered list. Never end a turn waiting for something you started (a reviewer
   agent, a test run): run it in the foreground, or wait for it, and act on it in the same turn. "Still running"
   is not a checkpoint.
9. **public/ and help/ are read-only references.** Do not edit, commit or build in them. If you find a bug
   there, tell the developer and work around it in the plugin, saying where. The harness's own files (`docs/`,
   `scripts/`, `.claude/`, this file) change only when the developer asks: write what misled you or was missing
   under **Harness feedback** in the plugin's `NOTES.md`, and list it in the final report.
10. **Secrets stay out.** Keys live in `~/.grok/config.yaml` and the stand's credentials store, never in code,
    commits, logs or test files.

## Where to look

| You need | Read |
|---|---|
| A map of public and help, what lives where | [docs/workspace.md](docs/workspace.md) |
| Platform concepts: functions, roles, semantic types, data frames, events | [docs/platform.md](docs/platform.md) |
| How to find what already exists | [docs/reuse.md](docs/reuse.md) |
| What a finished plugin looks like (Datagrid, built from one behavior description) | [docs/reference-plugin.md](docs/reference-plugin.md) |
| The canonical example for each kind of extension | [docs/examples.md](docs/examples.md) |
| How-tos: identifiers, file viewers, importers, exporters, menus, panels, viewers, apps | [docs/recipes/](docs/recipes/README.md) |
| Chem, Bio, Helm, Peptides, SequenceTranslator, curves | [docs/domains/](docs/domains/README.md) |
| UI with u2 | [docs/ui-u2.md](docs/ui-u2.md) |
| How it looks: screenshots of every state, icons, fit, alignment, measured | [docs/visual-check.md](docs/visual-check.md) |
| Building, publishing, package tests, BDD, stands | [docs/testing.md](docs/testing.md) |
| Traps that cost earlier developers hours | [docs/pitfalls.md](docs/pitfalls.md) |

## Skills

| Skill | When |
|---|---|
| **dg-setup** | first run, a missing clone, choosing or changing the stand |
| **dg-intake** | before any new feature: the questions, then `SPEC.md` |
| **dg-develop** | the build loop, from reuse map to a tested, reviewed plugin |
| **dg-ui** | building UI with u2 |
| **dg-test** | package tests, BDD features, visual, leak and speed checks on the stand |
| **dg-review** | a review in a fresh context before you call work done |
| **dg-refresh-harness** | Datagrok team only: bring this harness up to date with the platform |

`node scripts/setup.mjs skills` also links public's own skills here (the list and the reason for each is in
`scripts/public-skills.json`). For example: create-package, create-custom-viewer, create-file-viewer,
add-info-panel and add-package-tests.

## Tools in this folder

| Command | What it does |
|---|---|
| `node scripts/setup.mjs status \| link \| clone \| pull \| set \| skills` | the clones, the stand, the tools |
| `node scripts/stand.mjs list \| check <alias>` | the stands grok knows, and whether one works, with its plugin versions |
| `node scripts/stand-eval.mjs <alias> <file.js> [--arg x] [--shot out.png] [--shots dir]` | run JS in a logged-in page on the stand and print the result; the code can call `shot(name)` and `audit(selector)` |
| `scripts/probes/functions.js`, `renderers.js`, `semtypes.js`, `leak-check.js`, `layout-audit.js`, `viewer-states.js`, `package-tests.js` | probes for stand-eval: what functions and renderers exist, how a table's columns are typed, a viewer's leaks, what is cut off or misaligned, a viewer in every size and property extreme (screenshots), a plugin's tests run in the page |
| `node scripts/plugin-test.mjs <alias> <plugin> [grok test flags]` | the plugin's package tests on the stand |
| `node scripts/plugin-bdd.mjs <alias> <plugin> compile \| run \| list-steps` | the plugin's BDD features on the stand |
| `node scripts/check-refs.mjs` | check that every `public/` and `help/` path in this harness exists |
