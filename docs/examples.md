# Canonical examples

One proven example per kind of extension, all in `public/packages` (paths resolve through the `public/` link).
Open the example before writing your own, copy its registration and shape, and build the UI with u2
([ui-u2.md](ui-u2.md)). The recipes in [recipes/](recipes/README.md) add the steps and traps.

## Registering functions

Use the TypeScript decorators (`@grok.decorators.*` from `datagrok-api/grok`) on static methods of an exported
class in `src/package.ts`. For viewers, filters and cell renderers, use the class decorators. The build
generates comment-annotated wrappers into `src/package.g.ts`, which `package.ts` re-exports
(`export * from './package.g';`). Commit it, and never edit it: `grok api` or the build regenerate it.

```ts
export * from './package.g';
export const _package = new DG.Package();
export class PackageFunctions {
  @grok.decorators.fileViewer({fileViewer: 'eps'})
  static previewEps(file: DG.FileInfo): DG.View { ... }
}
```

- Give a role with `meta: {role: '...'}`, not `tags`.
- Comment annotations are still required in three places: `detectors.js`, script and SQL headers, and the `test`
  and `initAutoTests` entry points in `package-test.ts`.
- The decorator list is in `public/js-api/src/decorators/functions.ts`; the docs are
  `help/develop/advanced/decorators.md` and `help/develop/function-roles.md`.
- Some of public's own notes still say "comments, not decorators" (`public/.claude/rules/function-metadata.md`).
  They are out of date.

## The catalog

| Kind | Canonical example | Registration | Also see |
|---|---|---|---|
| Identifiers linked to a database | `public/packages/Chembl/src/explorer-config.ts`, `src/handlers.ts` | `@grok.decorators.autostart()` → `DBExplorer.initFromConfig` | [recipes/identifiers.md](recipes/identifiers.md) |
| Identifier without a database | `public/packages/Grit/src/package.ts`, `src/grit-issue-handler.ts` | `DG.ObjectHandler.register` + `DG.SemanticValue.registerRegExpDetector` | `public/packages/Chemspace/package.json` (`meta.semanticTypes`) |
| File viewer | `public/packages/EpsViewer/src/package.ts` | `@grok.decorators.fileViewer({fileViewer: 'eps'})` | content check: `public/packages/Plates/src/package.ts` (`fileViewerCheck`); u2 file viewer: `public/packages/Jmp/src/formats/jmp/jmp-viewer.ts` |
| File importer (parser) | `public/packages/Jmp/src/package.ts` (binary), `public/packages/Dendrogram/src/package.ts` (text) | `@grok.decorators.fileHandler({ext: 'jmp'})` | `public/packages/Arrow/src/package.ts`, `public/packages/SQLite/src/package.ts` |
| File exporter (saver) | `public/packages/Arrow/src/package.ts` (`saveAsParquet`) | `@grok.decorators.fileExporter({description: 'Save as Parquet'})` | `help/develop/how-to/files/file-exporters.md` |
| Top menu item | `public/packages/PowerPack/src/package.ts` (`compareColumns`) | `func({'top-menu': 'Data \| Compare Columns...'})` | gated by semantic type: `public/packages/Dendrogram/src/package.ts` (`requiresSemType`) |
| Context menu | `public/packages/BiostructureViewer/detectors.js` | `grok.events.onContextMenu` in an autostart in `detectors.js` | viewer menu: `public/packages/PowerPack/src/package.ts` |
| Ribbon icon on table views | `public/packages/Grokky/src/ai/ui.ts` | `@grok.decorators.init()` + `setRibbonPanels` + `onViewAdded` | own view: `public/packages/Jmp/src/formats/jmp/jmp-viewer.ts` |
| Context-panel panel | `public/packages/PubChemApi/src/package.ts` (`pubChemPanel`) | `@grok.decorators.panel({name: 'Databases \| PubChem \| Info'})` + a semType parameter | on a column with a condition: `public/packages/PowerPack/src/package.ts` (`Formula`) |
| Autostart and init | `public/packages/Arrow/src/package.ts` | `@grok.decorators.autostart()`, `@grok.decorators.init()` | `help/develop/function-roles.md` |
| Package settings | `public/packages/KnimeLink/package.json` (`properties`), `src/knime-client-factory.ts` | `package.json` `properties`; read `_package.settings` | custom editor: `public/packages/Chembl/src/settings.ts` |
| App with routing | `public/packages/MolTrack/src/package.ts` | `@grok.decorators.app` + `appTreeBrowser`; a `meta.url` parameter | `help/develop/how-to/apps/routing.md` |
| Custom view | `public/packages/MetabolicGraph/src/view.ts` | an app function that returns the view | with u2: `ViewHost` ([ui-u2.md](ui-u2.md)) |
| Viewer (JsViewer), u2 | `public/packages/Datagrid/src/viewer/data-grid-viewer.ts` | `@grok.decorators.viewer` class decorator, or a `viewer` function | [recipes/viewers.md](recipes/viewers.md) |
| Viewer properties | `public/packages/Charts/src/viewers/word-cloud/word-cloud-viewer.ts` | `this.string/int/bool/column(...)` in the constructor | `public/js-api/src/viewer.ts` |
| Filter | `public/packages/Widgets/src/filters/multi-value-filter.ts` | `func({outputs: [{type: 'filter'}], meta: {role: 'filter'}})` | **not** `radio-button-filter.ts` in the same folder: it re-includes rows that other filters removed |
| Cell renderer | `public/packages/Plates/src/plate/plate-cell-renderer.ts` | `@grok.decorators.cellRenderer({cellType: 'Plate'})` | the smallest: `public/packages/PowerGrid/src/cell-types/bar-cell-renderer.ts` |
| Editing in a cell | `public/packages/PowerGrid/src/cell-types/multi-choice-cell-renderer.ts` (`onClick`) | renderer hooks + `gridCell.setValue(v, true)` | |
| Semantic type detector | `public/packages/Charts/detectors.js` | `//meta.role: semTypeDetector` in `<Package>PackageDetectors` | content-based: `public/packages/BiostructureViewer/detectors.js` |
| Converter (value → semType) | `public/packages/Chembl/src/package.ts` (`chemblIdToSmilesTs`) | `meta: {role: 'converter', inputRegexp: ...}` | |
| Column tooltip | `help/develop/how-to/grid/column-tooltip.md` | `meta: {role: 'tooltip'}` | own grid: `public/packages/EDA/src/ttest/ttest-ui.ts` (`onCellTooltip`) |
| Grid customization | `public/packages/EDA/src/group-comparison/conclusion-column.ts` | `grid.onCellPrepare`, `col.meta.colors` | `public/packages/ApiSamples/scripts/grid/` |
| Docking | `public/packages/EDA/src/ttest/ttest-ui.ts` | `view.dockManager.dock(...)`; with u2, `ViewHost.of(view).dock` | |
| Curves in a column, one curve on a canvas | `public/packages/Prism/src/prism/prism-curves.ts` | `semType = 'fit'`, `meta.cellRenderer = 'fit'` | [domains/curves.md](domains/curves.md) |
| Queries and connections | `public/packages/SureChembl/queries/queries.sql`, `connections/surechembl.json` | SQL header annotations | the simplest: `public/packages/Samples/queries/postgres-northwind.sql` |
| Scripts in a plugin | `public/packages/Samples/scripts/python/bmi.py`, `public/packages/Dendrogram/scripts/distance.py` | `#name`, `#language`, `#input`, `#output` | R: `public/packages/NLP/scripts/sentiment.R` |
| Docker container | `public/packages/ApiTests/dockerfiles/apitests-docker-test1/` | `dockerfiles/<name>/Dockerfile` + `container.json` | calling it: `public/packages/Boltz1/src/utils/boltz-service.ts` |
| Package tests | `public/packages/SQLite/src/tests/sqlite-tests.ts`, `public/packages/SQLite/src/package-test.ts` | `category`/`test`/`expect` from `@datagrok-libraries/test/src/test` | viewer smoke test: `public/packages/PhyloTreeViewer/src/tests/viewers.ts` |
| BDD features | `public/packages/Dendrogram/bdd/`, `public/packages/Datagrid/bdd/`, `public/packages/Jmp/bdd/` | Gherkin + `grok-bdd compile` | [testing.md](testing.md) |
| Demo | `public/packages/Datagrid/src/package.ts` (`datagridDemo`) | `@grok.decorators.demo({demoPath: ...})` | `help/develop/how-to/misc/write-demo-scripts.md` |

## Chemistry and biology

Chem, Bio, Helm, Peptides and SequenceTranslator are not in public. To use them, see the guides in
[domains/](domains/README.md) and the samples in `public/packages/ApiSamples/scripts/domains/`. Public plugins
that call them are good examples of calling them from outside:

- `public/packages/Datagrid/src/cards/structure.ts`: draws molecules on cards through `Chem:canvasMol`.
- `public/packages/Admetica/src/utils/admetica-utils.ts`: `Chem:getProperties`.
- `public/packages/Dendrogram/src/utils/tree-helper.ts`: `getSeqHelper` and fingerprints.
- `public/libraries/db-explorer/src/renderer.ts`: a HELM input used as a read-only renderer.

## Do not copy

- `public/packages/Widgets/src/filters/radio-button-filter.ts`: not collaborative with other filters.
- `this.int('valueColumnName', 'age')` in `help/develop/how-to/viewers/develop-custom-viewer.md`: an int with a string default.
- `tags: [...]` in decorators, and `//@ts-ignore tags: ['cellRenderer']`: legacy; use `meta: {role}`.
- Imports from `@datagrok-libraries/utils/src/test`: use `@datagrok-libraries/test/src/test`.
- `grok.functions.call('Curves:FitChartCellRenderer')` from Curves' `package-api.ts`: the registered name is
  `_FitChartCellRenderer`.
- Any `ui.*`-built UI in a how-to or skill: take the wiring, and build the UI with u2.
