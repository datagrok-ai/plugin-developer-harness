# Viewers

A viewer is a `DG.JsViewer` that a user adds to a table view like the built-in ones. It follows the table's
current row, selection and filter, and saves its properties in layouts and projects.

Public skill: **create-custom-viewer** (registration, properties). Build the UI with u2 ([../ui-u2.md](../ui-u2.md)).
Help: `help/develop/how-to/viewers/develop-custom-viewer.md`.

## Shape

Copy `public/packages/Datagrid/src/viewer/data-grid-viewer.ts`:

```ts
@grok.decorators.viewer({name: 'My viewer', description: '...', toolbox: true})
export class MyViewer extends DG.JsViewer {
  private attached: Scope | null = null;
  constructor() {
    super();
    this.myColumnName = this.column('my', {semType: DG.SEMTYPE.MACROMOLECULE});   // properties first
  }
  onTableAttached(): void {
    this.release();
    const df = this.dataFrame;
    const scope = this.attached = Scope.root('my-viewer');
    const control = scope.build(() => component((self) => {
      self.subscribe(df.onCurrentRowChanged, () => ...);
      self.subscribe(df.selection.onChanged, () => ...);
      self.subscribe(df.filter.onChanged, () => ...);
      return {root: ...};
    }, {name: 'my-viewer'}));
    this.root.replaceChildren(control.root);
    this.addStatusProvider('my-viewer', () => ({values: {cards: ...}}));
  }
  onPropertyChanged(p: DG.Property | null): void { super.onPropertyChanged(p); /* re-read settings */ }
  detach(): void { this.release(); this.removeStatusProvider('my-viewer'); this.root.replaceChildren(); super.detach(); }
  private release() { this.attached?.dispose(); this.attached = null; }
}
```

- `Scope.root(...)`, `component` and `self.subscribe` come from `@datagrok-libraries/u2`. Every platform event is
  subscribed through the owner, so `detach` ends them all.
- The platform keeps a closed viewer object, and may detach a viewer and re-attach it to another table. So
  `onTableAttached` releases first, and `detach` lets go of everything. See
  `public/packages/Datagrid/CLAUDE.md`, "Platform traps".
- Properties: `this.column`, `this.string`, `this.int`, `this.bool`, `this.choices` (`public/js-api/src/viewer.ts`).
  Names of column properties end in `ColumnName`. Example: `public/packages/Charts/src/viewers/word-cloud/word-cloud-viewer.ts`.
- Pick the column by semantic type when the property is empty:
  `df.columns.bySemType(DG.SEMTYPE.MACROMOLECULE)`, or loop over the columns checking `semType` and `meta.units`.

## Following the table

| The user | Event | Read |
|---|---|---|
| moves the current row | `df.onCurrentRowChanged` | `df.currentRowIdx` (-1 when none) |
| selects rows | `df.selection.onChanged` | `df.selection.getSelectedIndexes()`, `df.selection.trueCount` |
| filters | `df.filter.onChanged` | `df.filter` |
| edits values | `df.onValuesChanged`, `df.onDataChanged` | |

- These events fire in bursts, for example while dragging a selection. Debounce, or rebuild only the items that
  changed, keyed by row index or value.
- Hundreds of selected rows: put the items in a u2 `VirtualGrid` (cards side by side, as many per row as fit) or
  `VirtualList` (vertical). Each cell renders only when it is visible. u2 has no horizontal virtual list
  ([../ui-u2.md](../ui-u2.md)).

## Drawing on cards

- **Molecules:** `Chem:canvasMol` onto a canvas the card owns (`public/packages/Datagrid/src/cards/structure.ts`,
  [../domains/chem.md](../domains/chem.md)).
- **HELM and sequences:** through Helm and Bio ([../domains/helm.md](../domains/helm.md)).
- **Curves:** the Curves renderer onto a canvas ([../domains/curves.md](../domains/curves.md)).

For a canvas, size it for `window.devicePixelRatio` and scale the context, or drawings look blurred. Cache what is
expensive per value (a converted molecule, a computed curve) in a bounded map owned by the viewer's scope, so
scrolling back costs nothing.

## Tests

- **Package test:** add the viewer to a table (`tv.addViewer('My viewer')`), wait with `awaitCheck` for its status
  provider, change the current row and the selection, check the numbers, close it.
  `testViewer(...)` from `@datagrok-libraries/test` is the generic smoke test.
- **BDD:** add the viewer through the UI, click rows, read the status provider or what is visible.
  Example features: `public/packages/Datagrid/bdd/features/`, `public/packages/Dendrogram/bdd/features/viewer/`.
- **Leaks and speed:** [../testing.md](../testing.md).
