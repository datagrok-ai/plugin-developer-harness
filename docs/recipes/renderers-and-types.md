# Cell renderers, filters, semantic types, converters

Public skills: **create-cell-renderer**, **create-custom-filter**, **create-semantic-type-detector**.
Help: `help/develop/how-to/grid/custom-cell-renderers.md`, `help/develop/how-to/viewers/custom-filters.md` and
`help/develop/how-to/functions/define-semantic-type-detectors.md`.

## Semantic types first

A semantic type says what a column's values mean: `Molecule`, `Macromolecule`, `fit`, your own identifier. It decides
the renderer, the panels, the menus that apply and the filters offered. Datagrok and the plugins already detect
molecules, sequences (with notation units) and curves. Do not write a detector for those.

- **Your own type:** a detector in `detectors.js`, in a class named `<PackageName>PackageDetectors`, with comment
  annotations only (it is plain JS, loaded without the bundle). See `public/packages/Charts/detectors.js`.
  Content-based: `public/packages/BiostructureViewer/detectors.js` (`DG.Detector.sampleCategories`). Keep detectors
  cheap: they run on every column of every table.
- **Detection may need the plugin's own load.** When you create a column in code and know its type, set
  `col.semType`, plus `col.meta.units` for sequences.

## Cell renderer

- **Example:** `public/packages/Plates/src/plate/plate-cell-renderer.ts`.
  `@grok.decorators.cellRenderer({cellType: 'Plate'})` on a `DG.GridCellRenderer` with `render(g, x, y, w, h,
  gridCell, style)`, `getDefaultSize`, and the context value for the context panel.
- **Smallest:** `public/packages/PowerGrid/src/cell-types/bar-cell-renderer.ts`.
- **Gate it by column tags:** `columnTags: 'quality=Macromolecule, units=fasta'` (`help/develop/advanced/decorators.md`).
- **Editing in a cell:** use the renderer's `onClick` and `onKeyDown` hooks, then `gridCell.setValue(v, true)`
  (`public/packages/PowerGrid/src/cell-types/multi-choice-cell-renderer.ts`).
- **Performance:** `render` runs for every visible cell on every repaint. Cache per value, draw synchronously from
  the cache, and when an async result lands, invalidate the grid instead of awaiting inside `render`.
- **Using another plugin's renderer** outside the grid: renderers load lazily, so
  `DG.GridCellRenderer.byName(name)` is null until a grid has shown such a column. Get one through its plugin's
  function instead. For curves, see [../domains/curves.md](../domains/curves.md); for HELM, see
  [../domains/helm.md](../domains/helm.md).

## Filter

- **Example:** `public/packages/Widgets/src/filters/multi-value-filter.ts`, registered with
  `meta: {role: 'filter'}` and a `filter` output (`public/packages/Widgets/src/package.ts`).
- **Collaborate with other filters:** in `applyFilter()`, only clear bits (`filter.set(i, false, false)`), then
  `fireChanged()`. Never set bits back on. `radio-button-filter.ts` in the same folder does, and breaks other filters.
- Build the filter's UI with u2.

## Converter

A converter turns a matching string into a value of a semantic type, for example a pasted ID into a molecule.
`public/packages/Chembl/src/package.ts` (`chemblIdToSmilesTs`) uses
`meta: {role: 'converter', inputRegexp: '(CHEMBL[0-9]+)'}` and an output with `semType: 'Molecule'`.

## Tests

- **Package tests:**
  - a detector on a column built in the test;
  - a renderer drawing onto a canvas without throwing;
  - a filter with another filter applied, checking that it does not re-include rows;
  - a converter's result.
- **BDD:** the grid shows the rendered cells, and the filter panel narrows the rows.
