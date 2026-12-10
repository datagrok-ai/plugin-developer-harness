# Pitfalls

Traps that cost earlier developers time. Each has its fix.

## Tools and publishing

- **`grok publish` and `grok test` without an alias go to grok's default server.** That may be a shared or
  production stand. Always name the developer's stand: `grok publish <alias>`, `grok test --host <alias>`.
- **`grok create MyPlugin` makes the folder and package `Myplugin`:** it lowercases all but the first letter. Check
  what it created. Set `friendlyName` in `package.json` for the display name.
- **The grok CLI needs Node 22.12 or later.**
- **`grok login <url>`** registers a key pair. It needs Datagrok 1.28 or later. For an older server, use a developer
  key with `grok config add --alias <name> --server <url>/api --key <key>`.
- **`grok test` builds and publishes the plugin in debug mode first,** unless you pass `--skip-build --skip-publish`.
  It finds the plugin by name in the parent folder.
- **A debug publish is visible only to you.** Others on the stand keep seeing the released version, or nothing.
  To show someone else, the developer releases (`--release`), which is their decision.
- **`src/package.g.ts` is generated.** Never edit it. Fix the decorators in `package.ts` and rebuild.
- **Typed wrappers of the private plugins are not on npm** (Chem's and Bio's npm packages carry no `package-api.ts`).
  Write your own small typed module for the calls you make.

## Old guidance to ignore

Some of public's own guidance predates current practice:
- `public/.claude/rules/function-metadata.md` says to use comments, not decorators. Use decorators
  ([examples.md](examples.md)).
- `public/.claude/rules/code-style.md` and the `ui` skill name `ui.*` as the UI primitives. Use u2.
- The help how-tos build UI with `ui.*`. Take their wiring, and build the UI with u2.
- `public/.claude/skills/add-package-tests/SKILL.md` imports from `@datagrok-libraries/utils/src/test`. Use
  `@datagrok-libraries/test/src/test`. It also points to `public/packages/Chem`, which is no longer public.
- `public/.claude/skills/test-package/SKILL.md` assumes the Datagrok team's folder layout. Use the commands in
  [testing.md](testing.md).
- `webpack.config.js` advice in older notes: plugins now build with `grok build` (rspack) and no bundler config.
- READMEs of `@datagrok-libraries/u2` and `@datagrok-libraries/bdd` say they are not on npm. Both are.
- Links in help and READMEs to `public/packages/Chem`, `Bio`, `Helm`, `Peptides` or `SequenceTranslator`: those
  plugins moved out of public. Use [domains/](domains/README.md).

## Platform

- **Renderers load lazily.** `DG.GridCellRenderer.byName('fit')` (or `'helm'`) returns null until a grid has shown such
  a column. To draw with another plugin's renderer outside a grid, get it through its function
  ([domains/curves.md](domains/curves.md), [domains/helm.md](domains/helm.md)).
- **A closed viewer is kept by the platform.** `detach` must release everything the viewer holds for its table, and
  `onTableAttached` must release what an earlier attach built (`public/packages/Datagrid/CLAUDE.md`, "Platform traps").
- **Missing values are not null.** A missing float reads as `DG.FLOAT_NULL`, a missing int as a large negative number.
  Check `col.isNone(i)`.
- **Float precision.** Columns made by formulas or `fromList` are 32-bit, so `0.1 + 0.2` and a file's `0.3` differ.
  Compare with a relative tolerance.
- **Friendly names collide.** Several functions share one friendly name. Call by the JS name, the probe's `call`
  ([reuse.md](reuse.md)).
- **Events fire in bursts** (dragging a selection fires many changes). Debounce, or update only what changed.
- **Bare subscriptions leak.** Every `.subscribe(` needs an owner that ends it ([ui-u2.md](ui-u2.md)).

## Chemistry and biology

- **Do not bundle RDKit or call `Chem:getRdKitModule`.** Use Chem's functions or `Chem:getChemModule`
  ([domains/chem.md](domains/chem.md)).
- **Some Chem functions run Python on the stand** (R-groups, MCS), so they need its scripting container. Check
  before relying on them, and keep them out of BDD features.
- **`Helm:getMolfiles` returns monomer-level pseudo-molfiles,** not atoms. Bio converts HELM to real molecules
  ([domains/helm.md](domains/helm.md)).
- **Monomer library records carry no mass.** Compute masses from the molecule, through Chem, or with the HELM
  tools ([domains/bio.md](domains/bio.md)).
- **Bio's sequence-to-molecule conversion needs Chem as well.**
