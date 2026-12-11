# UI with u2

Every piece of UI a plugin builds is u2 (`@datagrok-libraries/u2`, on npm). u2 gives you components,
inputs, forms, dialogs, menus, virtualized lists and grids, and one ownership model. Everything is built
inside an owner and disposed with it, so nothing outlives the viewer, panel or view that showed it.

Public's skills, help's how-tos and most older plugins build UI with the pre-u2 `ui.*` API. Take their
registration and wiring (how a viewer, panel or app is declared), and build what the user sees with u2.

## Read, in this order

1. `public/libraries/u2/AGENTS.md`: the ten ideas and the rules, each with a right and a wrong example. It is
   short; read all of it before writing UI.
2. `public/libraries/u2/docs/samples/README.md`: copy-ready code for the everyday jobs. The samples include
   `virtual-list.ts`, `card.ts`, `dialog-form.ts`, `property-form.ts`, `app-view.ts`, `table-view-chrome.ts`,
   `menus.ts`, `notify.ts`, `async-search.ts`, `dataframe-binding.ts` and `master-detail.ts`, all in
   `public/libraries/u2/docs/samples/`.
3. `public/libraries/u2/docs/recipes/`: picking between neighbours (`forms-and-details.md`, `catalog-table.md`,
   `shell-integration.md`, `list-item-rendering.md`).
4. `public/libraries/u2/README.md`: each rule with its reasons, and the testing kit.
5. `public/libraries/u2/src/dg/README.md`: how u2 meets the platform (views, docking, panels, `host()`).
6. `public/libraries/u2/manifest.json`: each component's use, when to use it, and what it is not for.

The npm package ships `AGENTS.md`, `README.md`, `docs/` and `manifest.json`, so inside a plugin they are also
under `node_modules/@datagrok-libraries/u2/`.

## The reference viewer: Datagrid

`public/packages/Datagrid/` is a `DG.JsViewer` built on u2. Copy its shape for any viewer.
`public/packages/Datagrid/src/viewer/data-grid-viewer.ts` shows it:

- `onTableAttached` opens a `Scope.root(...)` that owns everything built for the table: a `component` with
  `self.subscribe(df.onX, ...)` for every platform event. `detach` disposes that scope, clears the DOM and
  removes status providers. The platform keeps a closed viewer object alive, so `detach` must let go of
  everything.
- `this.root.replaceChildren(control.root)` mounts the u2 control.
- `addStatusProvider('<name>', () => ({values: {...}}))` reports what the viewer shows, so BDD features and
  tests can read it. `isRenderPending` and `onRendered` let tests wait for drawing instead of sleeping.
- The cards are a u2 `VirtualGrid` (`public/packages/Datagrid/src/viewer/card-view.ts`). Molecules are drawn
  on the cards through Chem (`public/packages/Datagrid/src/cards/structure.ts`).
- `public/packages/Datagrid/CLAUDE.md`, section "Platform traps": read it before writing a viewer. It covers
  viewers kept after closing, detach before re-attach, and property labels.

## Shapes

| You build | With | Example |
|---|---|---|
| a viewer | `DG.JsViewer` + `Scope.root` in `onTableAttached`, disposed in `detach` | Datagrid, above |
| a context-panel panel | a function with the `panel` role returning `DG.Widget.fromRoot(host(myComponent()))`. `host()` from `@datagrok-libraries/u2/dg` disposes it when the panel closes | `public/libraries/u2/src/dg/README.md`, the "host" lines |
| a view or app | `grok.shell.addView(ViewHost.create({name, content: () => myApp()}).view)`; an app home starts with `AppHeader` | `public/libraries/u2/docs/samples/app-view.ts`, `app-header.ts` |
| something docked beside a table view | `ViewHost.of(tableView).dock(control, 'right', {title})` | `public/libraries/u2/docs/samples/table-view-chrome.ts` |
| a dialog | u2 `Dialog`, `confirmDialog` | `public/libraries/u2/docs/samples/dialog-form.ts`, `confirm.ts` |
| a file viewer | a u2 control in a `ViewHost` | `public/packages/Jmp/src/formats/jmp/jmp-viewer.ts` |
| a list of many items | `VirtualList` (vertical rows, fixed height) | `public/libraries/u2/docs/samples/virtual-list.ts` |
| cards side by side | `VirtualGrid` (fixed-size cells; as many per row as fit, rows virtualized) | `public/packages/Datagrid/src/viewer/card-view.ts` |
| a table of records | `CatalogTable` / `DataTable` | `public/libraries/u2/docs/samples/catalog-table.ts`, `data-table.ts` |
| a picker of a column or table | `columnInput`, `tableInput` from `@datagrok-libraries/u2/dg` | u2 `AGENTS.md` rules |

u2 has **no horizontal virtual list**. `VirtualList`, `VirtualGrid`, `DataTable` and `VirtualTree` all
virtualize vertically. Use what u2 has:
- **cards side by side** (as many per row as fit, rows scrolling down): `VirtualGrid`;
- **one card per line:** `VirtualList`.

A `VirtualGrid` cell's width: compute it from the grid's width and your cell width, not from its `columns`
signal, which can lag a resize by a layout pass (every card then gets the whole width for a moment and its
drawings are cropped; found by a trial).

Never write your own virtualized scroller: it is code that u2 already maintains, tests and keeps accessible.
If the request asks for one row that scrolls sideways, tell the developer at intake that u2 has no such list.
Recommend `VirtualGrid` (or `VirtualList`), and build the sideways strip only if they still want it after hearing
the trade-off (new code to maintain). Never subclass or patch u2's internals.

## Drawing inside u2 controls

Canvas drawing is not u2's job, and not yours. A value is drawn by the renderer its plugin registered, through
`DG.GridCellWidget`. That is the grid's own drawing, sized to the box you give, and the widget passes the mouse to
the renderer (Helm's monomer tooltips work in it; checked on a stand, 2026-12-11). Two limits:
- The widget's cell shares the grid column of the grid it came from, and so does any state the renderer keeps there.
  Helm keeps one layout per HELM value: a widget drawing the table grid's own cell replaces that grid's layout, and
  monomer hover in the user's grid then finds nothing until it redraws (Helm 3.1.1). When the user's grid shows the
  same values, take your cells from a grid of your own (a holder table), not from the table view's grid.
- Links between columns work within one grid: Bio's monomer-to-atom hover highlights the molecule in the grid of the
  hovered sequence. To link the two on a card, give each card a one-row `DG.Grid` holding both, and check on the
  stand that the interaction works ([domains/bio.md](domains/bio.md), "Monomers and atoms, linked"; sample:
`public/packages/ApiSamples/scripts/domains/bio/monomer-hover-outside-grid.js`):

- **The value is in the table:** `DG.GridCellWidget.fromGridCell(grid.cell(column, row), {width, height})`. Take
  the cell from a grid that shows the column (the table view's grid), so renderers that keep state on the column
  (Helm's) work. Sample: `public/packages/ApiSamples/scripts/domains/helm/helm-grid-cell-widget.js`.
- **The value is computed** (a curve you built): register the plugin's renderer once
  (`DG.GridCellRenderer.register(await grok.functions.call('Curves:_FitChartCellRenderer'))`), then
  `DG.GridCell.fromValue(value)` with `cellType` set. Sample:
  `public/packages/ApiSamples/scripts/domains/curves/curve-widget.js`.
- **The value is computed but is a molecule or sequence** (a converted or shortened HELM, a molecule made by Bio): put
  it in a table of your own, in a column that copies the source column's tags (`semType`, `units`, and the renderer
  settings the user set on their column), and take the cells from a `DG.Grid` made over that table (it need not be
  shown). Chem's and Helm's renderers keep state on the column, so a bare `GridCell.fromValue` does not work for
  them. Copying the tags keeps the user's settings (colors, monomer width) in your drawing.
  - A grid that never paints does not load renderers. Register the plugin's renderer once:
    `DG.GridCellRenderer.register(await grok.functions.call('Chem:chemCellRenderer'))`. For HELM it is
    `Helm:helmCellRenderer`, for curves `Curves:_FitChartCellRenderer`; `scripts/probes/renderers.js` lists them all.
  - Sample: `public/packages/ApiSamples/scripts/domains/chem/molecule-grid-cell-widget.js`.
  - If a cell still falls back to `string`, set the column's renderer by name (`col.meta.cellRenderer`, the name
    `scripts/probes/renderers.js` lists for it). For HELM, do not copy the source column's `cell.renderer` tag onto
    a second column: with Helm 3.1.1, rings then draw blank in every viewer after the first (found by a trial and
    reproduced without its plugin). Copy the other tags.
  - Release the grid and the widgets with their owner: `grok_Widget_Kill(grid.root)`. `grid.detach()` alone leaves
    the grid and its two scroll bars in `DG.Widget.getAll()`.
- Check `widget.gridCell.renderer?.name` once: a cell whose renderer was not found falls back to `string`, and a
  widget made before its renderer loaded keeps drawing plain text. Make widgets after the renderer is there (a
  grid in the page that has painted the column, or a registered renderer), or make them again.

Draw only what is visible: a `VirtualGrid` or `VirtualList` cell renders when it is shown. Cache what is
expensive per value (a converted molecule, a computed curve), not per cell, and bound the cache. The domain
guides say which renderer draws what: [domains/chem.md](domains/chem.md), [domains/helm.md](domains/helm.md),
[domains/curves.md](domains/curves.md).

## Platform objects: release what you make

Platform objects you create in code are not owned by u2. Removing their element from the page does not release
them. Measured on Datagrok 1.27 to 1.28: each `DG.GridCellWidget` whose element is removed stays in
`DG.Widget.getAll()` and keeps a ResizeObserver. Release each one when its owner goes:

```ts
const widget = DG.GridCellWidget.fromGridCell(cell, {width, height});
self.own(() => (globalThis as any).grok_Widget_Kill?.(widget.root));   // in the component or cell that shows it
```

`grok_Widget_Kill(root)` is the platform's kill-walk; u2 itself releases the platform's property grid the same way
(`public/libraries/u2/src/dg/designer/look-grid.ts`). The JS API has no public wrapper for it yet. Likewise:
- close viewers made in code with `viewer.close()`;
- end every subscription through its owner;
- for a cell that a virtual list recycles, release its widget when the cell's item changes, not only when the list
  goes;
- after an `await`, build only inside the task's `t.build(...)` (u2 `AGENTS.md`, idea 3). In strict mode, a u2 call
  made outside it (a `Tooltip.bind` on a card) throws, and the card silently stops drawing.

The leak check in [testing.md](testing.md) counts `DG.Widget.getAll()` and ResizeObservers: run it with items
scrolling in and out.

## Checks

- `grok test` runs a package that depends on u2 in strict mode, so a u2 misuse fails the test.
- `@datagrok-libraries/u2/testing`: `u2test(body)` fails a test that leaves a scope, timer or listener live.
  `mount`, `user.click` and `byName` drive the UI as a user would. See `public/libraries/u2/README.md`, section
  "Testing". Datagrid's tests use it: `public/packages/Datagrid/src/tests/`.
- In the browser, `localStorage['u2.debug'] = '1'` turns on usage warnings, and `DG.U2.Usage.mode = 'throw'`
  makes them throw.
- `leakReport()` from `@datagrok-libraries/u2/dg` lists live scopes. [testing.md](testing.md) has the leak check
  to run before calling work done.
