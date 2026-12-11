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

## Options: every choice is a property

Users expect to adjust a viewer from its property panel (the gear, or the context panel when the viewer is
current), as with every built-in viewer. Do this whether or not the request mentions it:

- **Every column the viewer reads is a column property**, filtered to the columns that fit
  (`this.column('helm', {semType: DG.SEMTYPE.MACROMOLECULE})`, or a `columnTypeFilter`). Its default is the best
  match in the table, picked in `onTableAttached` when the property is empty: the table's current column if it
  fits, else the closest fit (for a HELM viewer, a column already in HELM before FASTA or separator; the column
  most of whose values the viewer can read), and table order only among equals. Never hard-code a column name. If nothing matches, show a short message that names what the
  viewer needs.
- **Every non-obvious choice is a property with a sensible default:** sizes (card width and height), what to show
  (toggles for each part of a card), counts and limits, modes, color coding, units and thresholds. Ask yourself:
  "would two users want this differently?" If yes, it is a property.
- **What a reviewer expects as properties**, at least:
  - the columns read;
  - sizes (item width and height, or a size mode);
  - which parts are shown;
  - the options of each part: for a curve, what the axes show, points or line, scale, axis labels; for a drawing,
    its size or zoom;
  - limits: how many items, cache sizes;
  - the choices the spec left to a default: mass type, units, sort order, color coding.
- **A column property filters by semantic type and column type only, not by units.** A Macromolecule property
  also offers FASTA and separator columns. Rather than rejecting them, accept any notation and convert values to
  the one you need through Bio's sequence handler (`getHelm(i)` gives HELM for any notation;
  [../domains/bio.md](../domains/bio.md)). Show a message only when conversion is impossible.
- **Properties apply live:** `onPropertyChanged` updates the view without a reload.
- **A size that a mode overrides** (card height while "fit height" is on) does nothing until the mode is off. Say
  so in its description, or turn the mode off when the user sets the size.
- **They are saved with the layout and the project.** Properties are, automatically. Do not keep a choice in a
  field that is not a property.
- **Group and describe them:** `category` for groups, a `description` that says what the property does, `min` and
  `max` for numbers, `choices` for modes. Every size, count and limit gets a `min` and `max` that keep the viewer
  usable: a card height of 1 or a width of 5 000 is a defect the user can reach from the property panel. (Data
  ranges, such as an axis minimum, need none.) Names of column properties end in `ColumnName`, and the property grid
  labels a property by its name, so name it as the user should read it.
- **Test them:** a package test changes each property and checks the effect. `scripts/probes/viewer-states.js`
  sets each number to its minimum and maximum and flips each toggle, with a screenshot of each
  ([../visual-check.md](../visual-check.md)). A BDD scenario changes the column
  through the property panel (the `viewers` tier has steps for properties by caption).

## Help

The viewer's help pane (the `?` and F1) shows `viewer.helpUrl`. Without one the platform makes up
`/help/visualize/viewers/<name>.md`, which does not exist, and the pane says "Help unavailable". Set it in
`onTableAttached`, not in the constructor (a value set in a `DG.JsViewer` constructor is lost), to the plugin's
README: `this.helpUrl = _package.webRoot + 'README.md'`, or to a `/help/...` page. Checked on a stand, 2026-12-11;
Datagrid does the same (`public/packages/Datagrid/src/viewer/data-grid-viewer.ts`).

## Below the size an item was designed for

When the viewer is narrower than one card, or shorter than one card, do not cut the card or make the user scroll
to see one item. Shrink the parts to the space (drawings scale, a curve keeps its axes down to Curves' own size
limits), and below that hide parts in a set order (the curve's axis titles, then the curve, then the structure),
with the HELM or the item's name last. A hidden part leaves a short line saying what is hidden and why, so an empty
area never reads as a failure. Do not let a part scroll inside its card (a long chain wraps or scales). Describe the
order in the spec, and check it with the states probe's "smallest" state.

## Following the table

| The user | Event | Read |
|---|---|---|
| moves the current row | `df.onCurrentRowChanged` | `df.currentRowIdx` (-1 when none) |
| selects rows | `df.selection.onChanged` | `df.selection.getSelectedIndexes()`, `df.selection.trueCount` |
| filters | `df.filter.onChanged` | `df.filter` |
| edits values | `df.onValuesChanged`, `df.onDataChanged` | |

- These events fire in bursts, for example while dragging a selection. Debounce, or rebuild only the items that
  changed, keyed by row index or value.
- Hundreds of selected rows: put the items in a u2 `VirtualGrid` (cards side by side, as many per row as fit; this
  is what "side by side" means here, since u2 has no list that scrolls sideways) or
  `VirtualList` (vertical). Each cell renders only when it is visible. u2 has no horizontal virtual list, and a
  hand-written one is not the fallback ([../ui-u2.md](../ui-u2.md)).
- A cell that scrolls back into view draws again. Keep what is costly to make (a converted molecule, a picture,
  a computed curve) in a bounded cache keyed by the value. Create renderers and editors once per viewer, never per
  cell.

## Cards: layout defaults

A viewer of cards (Datagrid is one) is judged by how well it uses the space:
- **Size each part for its content, then fit the viewer.** A drawing must stay as readable as the grid draws the
  same value. For HELM that is about 25 px per monomer, and a long chain wraps or scrolls inside its box rather than
  shrinking to unreadable. Give the card a height that fits a half-height viewer, by scaling parts or hiding them by
  a property, and offer "fit to viewer height".
- **Fill the width:** stretch the cells across the row (`VirtualGrid` stretches by default), or center the row. No
  wide empty gutters.
- **Messages are one compact line in the part they concern** ("Empty sequence", "Unknown monomer X"), not a grey
  box the height of the card.
- **Properties for the limits:** maximum cards, card width and height (or "fit"), and each part's options.
- **Curves lose parts when small:** axes from 100×55 px, axis titles from 180×140 ([../domains/curves.md](../domains/curves.md)).
  When fitting a card to a short viewer, keep the curve at least that big, or say what the user loses.
- **Caches belong to the viewer, not to a card.** A computation shared by cards (a converted molecule, a curve)
  is owned by the viewer's scope and lives until the viewer detaches. A card only waits for it. A computation owned
  by the first card that asked is cancelled when that card is recycled (a resize, a scroll, a property change), and
  every other card then shows the cancellation.

## Drawing on cards

- **Any value a renderer draws** (molecule, HELM, sequence, curve) goes in a `DG.GridCellWidget`: the grid's own
  drawing. Where the user hovers or clicks the value, use a one-row `DG.Grid` instead. Use the table grid's cell when the value is in the table, or a
  registered renderer for a computed value ([../ui-u2.md](../ui-u2.md), "Drawing inside u2 controls"). Release each
  widget with its card.
- `Chem:canvasMol` onto a canvas (`public/packages/Datagrid/src/cards/structure.ts`) suits static pictures and
  exports.
- Guides: [../domains/chem.md](../domains/chem.md), [../domains/helm.md](../domains/helm.md),
  [../domains/curves.md](../domains/curves.md).

For a canvas, size it for `window.devicePixelRatio` and scale the context, or drawings look blurred. Cache what is
expensive per value (a converted molecule, a computed curve) in a bounded map owned by the viewer's scope, so
scrolling back costs nothing.

## Rendered state for tests

`isRenderPending` (and `onRendered`) is what tests and screenshots wait on, so it must be exact. It is true from
construction until the first content is drawn, and again whenever any visible part is still computing or waiting
to draw. `onRendered` fires each time it turns false. A flag that turns false early makes tests pass or fail by
timing.

## Tests

- **Package test:** add the viewer to a table (`tv.addViewer('My viewer')`), wait with `awaitCheck` for its status
  provider, change the current row and the selection, check the numbers, close it.
  `testViewer(...)` from `@datagrok-libraries/test` is the generic smoke test.
- **BDD:** add the viewer through the UI, click rows, read the status provider or what is visible.
  Example features: `public/packages/Datagrid/bdd/features/`, `public/packages/Dendrogram/bdd/features/viewer/`.
- **Leaks and speed:** [../testing.md](../testing.md).
