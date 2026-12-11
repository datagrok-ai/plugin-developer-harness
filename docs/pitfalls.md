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
- **`grok create` writes comment-style registration and three dependencies (`cash-dom`, `dayjs`, `rxjs`) that make
  `grok check` warn.** Rewrite the registration with decorators, and `npm uninstall` the three.
- **`npm run build` does not type-check.** Run `npm run typecheck` too.
- **The Node test pass cannot load u2 plugins.** Use `--skip-node` (`scripts/plugin-test.mjs` adds it).
- **`src/package-api.ts`, which the build also generates, can carry wrong function names** (for example a
  capitalized name, or a missing `_` prefix). Do not call your own or another plugin's functions through it. Call
  `grok.functions.call('Pkg:exactName', ...)` with the name the functions probe shows. Leave the file alone: the
  build rewrites it.
- **`src/package.g.ts` is generated.** Never edit it. Fix the decorators in `package.ts` and rebuild.
- **Typed wrappers of the private plugins are not on npm** (Chem's and Bio's npm packages carry no `package-api.ts`).
  Write your own small typed module for the calls you make.

## BDD

- **grok-bdd's defaults are not your stand.** Without `DATAGROK_URL` and `DATAGROK_AUTH_TOKEN` it tries
  `http://localhost:8888`, an alias named exactly `localhost`, or admin/admin. It may also create a `bddsecond` user,
  which cannot be deleted. Run it through `scripts/plugin-bdd.mjs`.
- **Never `npx grok-bdd link` in a plugin installed from npm.** It replaces the library with a link to itself.
  Recovery: `node node_modules/.bdd-link-backup/bdd/bin/grok-bdd.js link --undo`, or reinstall.
- **Every feature starts with `Given user is logged in`.** Viewer steps need `"tiers": ["viewers"]` in
  `bdd/bdd.config.json`.
- **Row steps count from 1, and "should have N items" counts rendered rows.** Use "should have N items in total" for
  a virtual list.

## Package tests

- **`instanceof` your own class is false across `package.js` and `package-test.js`,** because each bundles its own
  copy. Find objects by what they report.
- **`expect(x, undefined)` checks `x === true`.**

## Old guidance to ignore

Some of public's own guidance predates current practice:
- `public/.claude/rules/function-metadata.md` says to use comments, not decorators. Use decorators
  ([examples.md](examples.md)).
- `public/.claude/rules/code-style.md` and the `ui` skill name `ui.*` as the UI primitives. Use u2.
- The help how-tos build UI with `ui.*`. Take their wiring, and build the UI with u2.
- `public/.claude/skills/add-package-tests/SKILL.md` imports from `@datagrok-libraries/utils/src/test`. Use
  `@datagrok-libraries/test/src/test`. It also points to the Chem package folder, which is no longer in public.
- `public/.claude/skills/test-package/SKILL.md` assumes the Datagrok team's folder layout. Use the commands in
  [testing.md](testing.md).
- `webpack.config.js` advice in older notes: plugins now build with `grok build` (rspack) and no bundler config.
- READMEs of `@datagrok-libraries/u2` and `@datagrok-libraries/bdd` say they are not on npm. Both are.
- Links in help and READMEs to the Chem, Bio, Helm, Peptides or SequenceTranslator package folders: those
  plugins moved out of public. Use [domains/](domains/README.md).

## Platform

- **Do not use `DG.GridCellRenderer.byName(...)` to draw outside a grid.** It returns null until a grid has shown such
  a column. After that, it returns a proxy that throws on a cell that is not on a grid. Get another plugin's renderer
  through its function, for example `await grok.functions.call('Curves:_FitChartCellRenderer')`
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

- **`grok.shell.o = x` freezes the context panel for about a second** (`setCurrentObject(x, true)`), so a second
  change soon after is dropped. To show objects in the panel one after another, use
  `grok.shell.setCurrentObject(x, false, true)`.
- **A shared computation owned by its first caller dies with it.** If cards share a cached promise, the cache and
  the work belong to the viewer's scope. A card's own `task` only awaits it.
- **A function's parameter defaults apply only in its dialog:** a call that omits an input passes null. Handle the
  missing value in the function.
- **Detection by sampling:** the platform's detector helper (`DG.Detector.sampleCategories`) counts empty values in
  its ratio, so a mostly empty column with one match can pass. Check the non-empty values yourself when that
  matters.
- **A `DG.GridCellWidget` stays alive after its element is removed** (in `DG.Widget.getAll()`, with a
  ResizeObserver). Release it with `grok_Widget_Kill(widget.root)` ([ui-u2.md](ui-u2.md), "Platform objects").
- **A `DG.GridCell.fromValue` cell finds its renderer only if that renderer is registered:** otherwise it draws as
  text. Register the plugin's renderer first.
- **A table made in code has no id** (`df.id` is undefined). Anything that tells tables apart by id (the page's
  hovered monomer, Bio's link) sees all such tables as one: set `df.id` to a unique string. `crypto.randomUUID()`
  exists only on https pages and localhost; use a counter.
- **A small `DG.Grid` used as a drawing** (one row, no chrome): a column added to its table after the grid exists
  widens the scroll range even when hidden (`syncNewColumns: false`); the grid gives a column the renderer's default
  width on its first paint, and keeps its row height when its box shrinks (set both the column width and
  `props.rowHeight` again in `onBeforeDrawContent`, and check that the drawing's ink fits the box at the smallest
  height the layout allows: a ring or a second chain is cut otherwise); a column is whole pixels, so one 0.5 px
  wider than the grid scrolls, and the scrollbar coming and going loops the page's ResizeObservers; it paints white
  where its `backColor` is transparent (paint the background it sits on); and a grid out of the page whose cell a
  `GridCellWidget` draws also loops the ResizeObservers (keep it in the page, out of sight).
- **CSV in code:** a HELM with links contains commas. Build such test data with `DG.Column.fromStrings`, or quote
  it, or the CSV splits it into extra columns.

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
