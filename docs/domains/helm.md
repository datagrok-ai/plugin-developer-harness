# Helm: drawing, editing and weighing HELM

Helm is the Datagrok plugin that draws and edits HELM (the grid renderer for `Macromolecule` columns with units
`helm`, the HELM editor and input, the Properties panel). Its source is private: this guide describes what it
registers on the stand and the public interfaces in `public/libraries/bio/src/helm/` (`helm-helper.ts`,
`types.ts`). Sequence handling, monomer libraries and HELM to molecule come from **Bio**: see [bio.md](bio.md).
Verified on a stand with Helm 3.1.1, Bio 3.1 and Chem 2.1; every sample cited ran there, and its picture was checked.

Get the helper once: `await getHelmHelper()` (plugin, from `@datagrok-libraries/bio/src/helm/helm-helper`) or
`await grok.functions.call('Helm:getHelmHelper')` (script). The first call in a page loads Helm (0.6 s); later
calls return at once.

## Drawing one HELM outside the grid

**0. `DG.GridCellWidget` over the column's grid cell (recommended when the value is in a table).** It draws
exactly as the grid does: Helm's renderer, readable monomers, rings and links, with its tooltips. Helm keeps one
layout per HELM value on the grid column, so a widget over the table view's own cell breaks monomer hover in the
user's grid for that value ([../ui-u2.md](../ui-u2.md), "Drawing inside u2 controls"): when the user's grid shows the
same values, use a grid of your own. Linking hover to a molecule needs both in one grid ([bio.md](bio.md),
"Monomers and atoms, linked"). The cell must come from a grid that shows the column:

```js
const widget = DG.GridCellWidget.fromGridCell(tv.grid.cell('helm', row), {width: 480, height: 180});
host.append(widget.root);
// release it when the card or viewer drops it: removing the element does not
self.own(() => globalThis.grok_Widget_Kill?.(widget.root));
```

Sample: `public/packages/ApiSamples/scripts/domains/helm/helm-grid-cell-widget.js`. For a HELM that is not in a
table (one you made by shortening a sequence), put it in a column of your own table, with the source column's
tags, and take the cell from a grid over that table ([../ui-u2.md](../ui-u2.md), "Drawing inside u2 controls").

**For many values at once** (cards, a list), this is still the route: one `GridCellWidget` per card on screen,
built when the card is shown and released when it goes, over the table view's grid or a grid of your own with one
row per value. The renderer is shared, its state lives on the column, and the user's column settings apply.

The other routes draw correctly too, but are for special cases. Route 2 draws on a canvas of your own, for a
picture composed with other drawing; it needs the warm-up described there, and the renderer's mouse handling is
lost. The web editor of route 1 is a heavyweight object per instance, with no dispose, so making
one per card costs memory and time as cards scroll in and out. It also scales each HELM to its box, so a long
chain becomes unreadable and a short one huge. Size the drawing for the chain length (the renderer wraps long
chains by Helm's `MonomersPerRow` setting).

**1. Web editor in view-only mode (for one value: a panel, a dialog).** Synchronous, 1-3 ms per value, numbers
the monomers, and the same object gives formula and mass.

```js
const helmHelper = await grok.functions.call('Helm:getHelmHelper');
const host = ui.div([], {style: {width: '500px', height: '200px'}});
const view = helmHelper.createHelmWebEditor(host, {viewonly: true, width: 500, height: 200});
view.editor.setHelm(helm);      // call again for the next value, e.g. on df.onCurrentRowChanged
view.resizeEditor(w, h);        // when the host is resized
```

Create it once and call `setHelm` per value. The public interface (`IHelmWebEditor`) has `editor`, `host` and
`resizeEditor`; there is no dispose method: drop the host. Sample: `helm-web-editor-view.js`.

**2. Helm's grid renderer on your own canvas (the exact grid picture, for a canvas you paint).**
`await grok.functions.call('Helm:helmCellRenderer')` returns the renderer. It keeps its state on the column of the
cell it draws, so the cell must come from a grid: hold the value in a one-row table with a HELM column, make
`DG.Grid.create(holder).cell('helm', 0)` once, then per value `holder.set('helm', 0, helm)` and
`renderer.render(g, 0, 0, w, h, cell, cell.style)`. The canvas must be `w·dpr × h·dpr` (CSS size `w × h`): this
renderer resets the transform and scales by `devicePixelRatio` itself, so a context scale does not matter. **The
first draw for a column paints nothing**: it starts the renderer's init (monomer library and helper). Await
`(await grok.functions.call('Bio:getMonomerLibHelper')).awaitLoaded()`, draw once, wait one macrotask
(`setTimeout(…, 50)`), then draw; from then on each draw is immediate (4 ms the first time a value is drawn, under
0.1 ms when repeated). A cell from a grid over your own table works too (`grid.cell(col, grid.tableRowToGrid(row))`).
Sample: `helm-renderer-canvas.js`.

**3. A one-row `DG.Grid`.** A table with one HELM column (semType `Macromolecule`, units `helm`), the grid sized
and stripped of headers (`showColumnLabels`, `showRowHeader` false, `rowHeight`). The grid picks Helm's renderer
from the column tags and loads it the first time it paints. Sample: `helm-one-row-grid.js`.

What does not work, with the evidence:

| Tried | Result |
|---|---|
| `renderer.render(..., DG.GridCell.fromValue(helm), ...)` | throws "Grid cell renderer back store (GridColumn or Column) not found" |
| `gridCell.render({context, bounds})` on a grid that never painted | draws the HELM string as text (default renderer) |
| `tv.grid.cell(col, row).renderer` before the grid painted | the `string` renderer; `DG.GridCellRenderer.byName('helm')` is null until a grid loads it |
| A canvas of `w × h` device pixels on a 2x screen | the drawing is cropped to its top-left quarter |
| `Helm:getMolfiles`, `editor.getMolfile()`, `helmHelper.getMolfiles([...])` | "HWE pseudo-molfile": monomers as atoms, not a structure. Use Bio ([bio.md](bio.md)) |
| `getHelmService()` from `public/libraries/bio/src/viewers/helm-service.ts` | throws: no plugin registers `Helm:getHelmService` |

## The HELM editor and input

- **Input:** `helmHelper.createHelmInput('Peptide')` (or `ui.input.helmAsync(name, options)` once Helm is loaded,
  see traps). Set the value with `input.setStringValue(helm)` and read `input.stringValue`; `{value: helm}` in the
  options leaves the input empty on Helm 3.1.1. `setStringValue` does not fire `onChanged`. `{editable: false}`
  gives a read-only drawing (what `public/libraries/db-explorer/src/renderer.ts` uses for HELM cards).
  Sample: `helm-input-value.js` (the older `public/packages/ApiSamples/scripts/ui/inputs/helm-input-ui.js` shows
  empty inputs and fails in a page where Helm is not loaded yet).
- **Full editor dialog:** `await grok.functions.call('Helm:openEditor', {mol: DG.SemanticValue.fromGridCell(gridCell)})`
  opens the editor on a grid cell's value (with Sequence, HELM, Properties, FASTA, BILN, Molecular Structure tabs).
  A value made from a table cell fails ("Null check operator used on a null value"). Saving back on OK was not tried.
- **Editor app in your own element:** `helmHelper.createWebEditorApp(host, helm)` (not tried here).

## Properties

| Source | Call | Gives |
|---|---|---|
| The view-only editor | `editor.getFormula()`, `editor.getMolWeight()`, `editor.getExtinctionCoefficient()` | from the monomer library, synchronous, no Chem: `C47H69N13O15S2`, 1120.265, 0.125 for the ring below |
| Helm's Properties panel | `Helm:propertiesWidget({sequence: DG.SemanticValue.fromTableCell(cell)})` → `DG.Widget` | formula, molecular weight, extinction coefficient (the same numbers) |
| Bio + Chem | `Bio:toAtomicLevelSingleSeq` then `Chem:getProperties({molecules, selected: ['MW']})` | 1120.279 (RDKit's average mass); 1202.507 for a linear 11-mer, equal to the editor's |

The ring: `PEPTIDE1{C.A.D.E.F.G.H.I.K.C}$PEPTIDE1,PEPTIDE1,1:R3-10:R3$$$V2.0`. RNA works too
(`RNA1{R(A)P.R(C)P.R(G)}$$$$V2.0`: 917.636). Sample: `helm-properties.js`.

## Splitting and joining HELM

Go through Bio's sequence handler; never split or join HELM strings yourself (rings, branches, chains, repeats,
inline SMILES monomers).

```js
const seqHelper = await grok.functions.call('Bio:getSeqHelper');
const sh = seqHelper.getSeqHandler(helmCol);              // a Macromolecule column with units 'helm'
const m = sh.getSplitted(row);                             // m.length monomers; m.getOriginal(i) → 'meA' (no brackets)
m.graphInfo.connections;                                   // [{monomerIndex1: 0, rGroup1: 3, monomerIndex2: 9, rGroup2: 3, ...}]
const head = sh.getRegion(0, 4, 'first 5');                // positions 1-5 of every row, joined back to HELM
```

For one value, make a one-row column (`DG.Column.fromStrings('helm', [helm])`, `semType` and `meta.units` set) and
use its handler. `getRegion` returns linear HELM such as `PEPTIDE1{[meA].G.L.F.D}$$$$` (connections dropped, no
`V2.0` suffix). It is right for one peptide chain only (Bio 3.1, checked on a stand): an RNA comes back as a
PEPTIDE chain of its parts (`RNA1{r(A)p.r(C)p...}` → `PEPTIDE1{r.A.p.r.C.p...}`), and two chains are merged into one
peptide. Check the polymer type and the chain count before using it, and say what you do for the others. Sample:
`helm-split-join.js`.

## Mass versus monomers removed

Leave out gaps first: an aligned (MSA) column has gap positions (`getSplitted(row).isGap(i)`), which `getHelm`
writes as `*` and no library has ([bio.md](bio.md), "Accept every notation"). Count monomers without them.
For `k = 0 .. n-1`: `sh.getRegion(0, n - 1 - k, 'r').get(0)` on the one-row column, then the editor's
`getMolWeight()` per HELM (5 ms for 11 values) or Bio's `getMolFromHelm` plus one `Chem:getProperties` call for
all of them (about 170 ms for 11). The two agree within 0.01 on linear peptides, and each step loses one residue
mass (W 186.21, V 99.13, K 128.17, K 128.17, V 99.13, I 113.16, ...). Sample: `helm-truncation-mass.js` (draws
the curve in a line chart).

## Task → call → sample

Samples are in `public/packages/ApiSamples/scripts/domains/helm/`.

| Task | Call | Sample |
|---|---|---|
| Draw one HELM in a panel or viewer | `createHelmWebEditor(host, {viewonly: true})`, `editor.setHelm` | `helm-web-editor-view.js` |
| Paint HELM on your own canvas | `Helm:helmCellRenderer`, a cell from a grid | `helm-renderer-canvas.js` |
| Show HELM in a small grid | `DG.Grid.create` over a one-row HELM table | `helm-one-row-grid.js` |
| Formula, MW, extinction | editor `getFormula`/`getMolWeight`, `Helm:propertiesWidget`, Bio + Chem | `helm-properties.js` |
| Monomers, connections, sub-sequence | `getSeqHandler`, `getSplitted`, `getRegion` | `helm-split-join.js` |
| Mass curve of a shortened HELM | `getRegion` + `getMolWeight`, cross-checked with Chem | `helm-truncation-mass.js` |
| HELM input | `createHelmInput`, `setStringValue` | `helm-input-value.js` |
| HELM to a molecule and draw it | `Bio:toAtomicLevelSingleSeq`, `Chem:canvasMol` | `.../domains/bio/sequence-to-molecule.js` |

## Traps

1. **GPL:** `@datagrok-libraries/hwe` (the HELM engine behind Helm, also on npm) is GPL-3.0-only. Do not bundle it to
   draw or parse HELM; call Helm and Bio instead. Value imports from `public/libraries/bio/src/helm/consts.ts` or
   `.../utils/macromolecule/utils.ts` pull it in (see [bio.md](bio.md#traps)).
2. `Helm:getMolfiles` and the editor's `getMolfile()` return **pseudo-molfiles** (monomers as atoms). For atoms,
   use Bio's `toAtomicLevelSingleSeq` or `getMolFromHelm`.
3. `getHelmService()` in `public/libraries/bio/src/viewers/helm-service.ts` throws: the function it looks up is not
   registered.
4. `ui.input.helmAsync` exists only after some bundle has imported `helm-helper.ts` (Helm does on load). In a fresh
   page it is `undefined`; call `Helm:getHelmHelper` first or use `createHelmInput`.
5. Renderers draw nothing on the first call for a column and throw for a value-only cell (route 2 above).
6. `getRegion` drops **every** connection, even when both ends stay: the region 1-4 of
   `PEPTIDE1{C.A.C.E.F.G}$PEPTIDE1,PEPTIDE1,1:R3-3:R3$$$V2.0` is the linear `PEPTIDE1{C.A.C.E}$$$$`.
7. A monomer missing from the user's library: Bio's conversion throws ("No structure generated: unknown monomer
   PEPTIDE:..."); the editor draws it as a grey hexagon and its `getMolWeight()` **silently leaves it out**
   (`A.[NoSuchMonomer].G` weighs 144.13). Check the symbols against the library before trusting a mass.
