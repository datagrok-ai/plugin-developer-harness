# Panels, menus and other changes to the platform's UI

Public skills: **add-info-panel**. Help: `help/develop/how-to/ui/add-info-panel.md`,
`help/develop/how-to/ui/context-actions.md`, `help/develop/how-to/grid/customize-grid.md` and
`help/develop/how-to/grid/column-tooltip.md`.

## Context-panel panel

A panel appears in the context panel when the user clicks a value of a semantic type, or a column, or another
object.

- **Example:** `public/packages/PubChemApi/src/package.ts`,
  `@grok.decorators.panel({name: 'Databases | PubChem | Info'})` with a parameter
  `@grok.decorators.param({options: {semType: 'Molecule'}}) molString: string`. The name's `A | B | C` nests the panel.
- **On a column, shown only when a condition holds:** `public/packages/PowerPack/src/package.ts` (`Formula`,
  `condition: 'PowerPack:isFormulaColumn(col)'`).
- **On your own identifier type:** `public/packages/BiostructureViewer/src/package.ts` (`PDB id viewer`).
- **With u2:** return `DG.Widget.fromRoot(host(myPanel(value)))`. `host()` from `@datagrok-libraries/u2/dg`
  disposes the control when the panel closes. Async content goes in the component (an `owner.task`), not in
  `ui.wait`.

## Top menu

- `@grok.decorators.func({'top-menu': 'Data | Compare Columns...', requiresTable: true})`, from
  `public/packages/PowerPack/src/package.ts`.
- Show the item only when it applies: `requiresSemType: 'Molecule'` or `requiresTableView: true`
  (`public/packages/Dendrogram/src/package.ts`).
- A function with parameters gets its input dialog from the platform. Do not build one unless the inputs need
  custom behaviour.
- Chemistry and biology go under the existing `Chem | ...` and `Bio | ...` menus.

## Context menu

- **Example:** `public/packages/BiostructureViewer/detectors.js`. `grok.events.onContextMenu.subscribe(...)` in an
  autostart inside `detectors.js` (cheap: it does not load the plugin's bundle). It branches on what was clicked
  (`args.args.item`: a `DG.GridCell` of a semantic type, a `DG.FileInfo`), and its items call package functions
  by name, which loads the plugin only when used.
- **A viewer's menu:** check `args.args.context instanceof DG.Viewer` (`public/packages/PowerPack/src/package.ts`).
- **The smallest sample:** `public/packages/ApiSamples/scripts/events/context-menu-events.js`.
- **Actions on a semantic value** (the Actions pane and right-click): `meta.action` on a function with one
  semType input (`help/develop/how-to/ui/context-actions.md`).

## Ribbon and toolbox

- **An icon on every table view:** `public/packages/Grokky/src/ai/ui.ts`. From an `init` function it handles the
  views already open and `grok.events.onViewAdded`, and does not add the icon twice. Own that subscription
  (u2's `Scope.root` or the package's lifetime).
- **On your own view:** `tv.setRibbonPanels([...tv.getRibbonPanels(), [icon]])`
  (`public/packages/Jmp/src/formats/jmp/jmp-viewer.ts`).
- **A viewer's icon in the toolbox:** `toolbox: true` in its decorator.

## Tooltips

- **For a column of a semantic type:** a function with `meta: {role: 'tooltip'}` and a column input, returning a
  widget (`help/develop/how-to/grid/column-tooltip.md`).
- **On a grid you own:** `grid.onCellTooltip(...)` (`public/packages/EDA/src/ttest/ttest-ui.ts`).

## Grid customization

- **Example:** `public/packages/EDA/src/group-comparison/conclusion-column.ts`. It uses `grid.onCellPrepare(...)` for
  per-cell style, and `col.meta.colors.setCategorical(...)` for color coding.
- **Samples:** `public/packages/ApiSamples/scripts/grid/`.

## Docking

- **Example:** `public/packages/EDA/src/ttest/ttest-ui.ts` (`view.dockManager.dock(...)`).
- **With u2:** `ViewHost.of(view).dock(control, 'right', {title})`. The control then closes with its view.

## Tests

- **Package tests:** call the panel or menu function and check the widget or the result.
- **BDD:** click a value, open the panel, check its content; open the menu and pick the item.
