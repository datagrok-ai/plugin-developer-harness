# Bio: sequences, notations, monomer libraries

Bio is the Datagrok plugin for macromolecules. Its source is private: this guide describes what it registers on
the stand and what the public library `@datagrok-libraries/bio` (`public/libraries/bio`) exposes. Everything here
was run on a stand with Bio 3.1, Helm 3.1.1 and Chem 2.1; the samples it cites run each call. Bio gives a plugin:

- **detection** of sequence columns (semantic type `Macromolecule`) in FASTA, separator and HELM (BILN not tried);
- the **sequence handler** of a column: notation, alphabet, the monomers of a row, regions, conversion;
- the **monomer library**: every monomer's name, SMILES, molfile and attachment points;
- **sequence to molecule** (needs Chem): one value, a column, or a molfile with the atoms of each monomer;
- renderers, panels and viewers (WebLogo), and analyses: alignment, identity, sequence space, activity cliffs.
  HELM drawing, the HELM editor and HELM properties come from **Helm**: see [helm.md](helm.md).

## How to call it

Two forms reach the same objects. In a plugin, import the helper; in a script (ApiSamples), where imports are not
possible, call the function it wraps.

```ts
// plugin
import {getSeqHelper} from '@datagrok-libraries/bio/src/utils/seq-helper';                // public/libraries/bio/src/utils/seq-helper.ts
import {getMonomerLibHelper} from '@datagrok-libraries/bio/src/types/monomer-library';   // .../types/monomer-library.ts
import {getHelmHelper} from '@datagrok-libraries/bio/src/helm/helm-helper';              // .../helm/helm-helper.ts (Helm)
import type {ISeqHandler} from '@datagrok-libraries/bio/src/utils/macromolecule/seq-handler';
const seqHelper = await getSeqHelper();
```

```js
// script (no imports), or a plugin that does not want the dependency
const seqHelper = await grok.functions.call('Bio:getSeqHelper');
const libHelper = await grok.functions.call('Bio:getMonomerLibHelper');
const helmHelper = await grok.functions.call('Helm:getHelmHelper');
```

The helpers throw "Package 'Bio' must be installed" without Bio. Every other feature is a function, called by its
exact JS name and parameter names (`DG.Func.find({package: 'Bio', name})[0].inputs`). The first call in a page waits
for Bio to start (0.5-2 s).

## Macromolecule columns and notations

| Notation (`col.meta.units`) | Value | Extra tags |
|---|---|---|
| `fasta` | `MKTAYIAKQR` (one letter per monomer) | `alphabet`: `PT`, `DNA`, `RNA`, `UN`; `aligned` `SEQ.MSA` when all rows have one length |
| `separator` | `M-K-T-A-Y` | `separator` (the character), `alphabet` |
| `helm` | `PEPTIDE1{[meA].G.L}$$$$V2.0` | `.alphabetIsMultichar` |
| `biln`, `custom` | read through notation providers (not tried here) | |

- `await grok.data.detectSemanticTypes(df)` (or `df.meta.detectSemanticTypes()`) sets `semType`, units and tags.
  A table read with `grok.dapi.files.readCsv` has no semantic types until then.
- Detection needs enough monomers: separator rows of 5 monomers were left untyped; 10 were detected.
- Tag a column yourself: `col.semType = DG.SEMTYPE.MACROMOLECULE; col.meta.units = 'fasta';` plus
  `col.setTag('alphabet', 'DNA')` (FASTA) or `col.setTag('separator', '-')` (separator). A HELM column needs only
  the semantic type and units. The handler then reads it.
- The notation strings are listed in `public/libraries/bio/src/utils/macromolecule/consts.ts` (`NOTATION`, `ALPHABET`, `TAGS`).

## The sequence handler

`seqHelper.getSeqHandler(col)` returns the column's `ISeqHandler` (cached on the column; 1 ms). Interface:
`public/libraries/bio/src/utils/macromolecule/seq-handler.ts`.

| Member | Gives |
|---|---|
| `notation`, `units`, `alphabet`, `separator`, `isHelm()`, `isMsa()` | what the column holds (HELM columns report alphabet `UN`) |
| `getSplitted(row)` | `ISeqSplitted`: `length`, `getOriginal(i)` (symbol without `[]`), `getCanonical(i)`, `isGap(i)`, `getOriginalRegion(start, end)` |
| `getSplitted(row).graphInfo` (HELM) | `connections` (0-based `monomerIndex1/2`, `rGroup1/2`), `chainIds`, `biotypes`, `polymerTypes`, `errors` |
| `getHelm(row)` | the row as HELM, from any notation |
| `convert(notation, separator?)` | a new column in that notation (not added to the table) |
| `getRegion(start, end, name)` | a new column with positions `start..end` (0-based, end included) of every row, in the column's notation |

`seqHelper.getSeqMonomers(col)` lists the distinct monomer symbols of a column.

## The monomer library

```js
const libHelper = await grok.functions.call('Bio:getMonomerLibHelper');
await libHelper.awaitLoaded();                       // 0.5 s cold
const lib = libHelper.getMonomerLib();               // the user's current library (all selected files merged)
lib.getPolymerTypes();                               // ['PEPTIDE', 'RNA', 'CHEM']
lib.getSummaryObj();                                 // {PEPTIDE: 1288, RNA: 394, CHEM: 40} on the test stand
lib.getMonomerSymbolsByType('PEPTIDE');
const a = lib.getMonomer('PEPTIDE', 'A');            // undefined for an unknown symbol (the interface says null)
```

A monomer has `symbol`, `name`, `smiles` with attachment points (`[*:1]` on alanine's N, `[*:2]` on its C=O), `molfile`,
`polymerType`, `monomerType` (`Backbone`, ...), `naturalAnalog`, `rgroups` (`{label: 'R1', capGroupName: 'H',
capGroupSMILES, alternateId}`), `id`, `author`, `createDate`, `meta`. **It carries no mass**: on the stand `meta.mw`
is null. Get masses from a whole sequence (below). `libHelper.getAvaliableLibraryNames()` lists the library files.

## Sequences to molecules (needs Chem)

Bio builds molecules through Chem's assembler, so Chem must be installed. Stereo is always absolute (Chem draws
`abs` labels). Results are V3000 molfiles.

| Call | Input | Output, time on the stand |
|---|---|---|
| `Bio:toAtomicLevelSingleSeq({sequence})` | one sequence, any notation (HELM recognised by `$$`) | molfile; 5 ms warm, 3-9 s on the first call of a page (Chem's engine starts) |
| `Bio:seq2atomic({seq, nonlinear})` | one sequence, layout chosen | molfile; `''` for an empty input |
| `Bio:getMolFromHelm({df, helmCol})` | a HELM column | molfile column `molfile(helm)`, semType Molecule, **not added** to the table |
| `Bio:toAtomicLevelColumn({table, sequence, nonlinear, highlight})` | a column in any notation | molfile column, **added** to the table |
| `seqHelper.helmToAtomicLevel(helmCol)` | a HELM column | `{molCol, warnings}` |
| `seqHelper.getHelmToMolfileConverter(lib)` then `seqHelper.helmToAtomicLevelSingle(helm, converter)` | one HELM, **synchronous** after the converter (11 ms once) | `{molfile, monomers}`: `monomers` maps a 0-based position to `{symbol, biotype, atoms, bonds}` (0-based indices into the molfile); 2-16 ms |

Draw it with `Chem:canvasMol({x: 0, y: 0, w, h, canvas, molString, scaffoldMolString: '', options: {},
renderingOptions: {}})` (CSS pixels; Chem sizes the canvas for the pixel ratio; 7 ms warm) or take an element from
`Chem:drawMolecule({molStr, w, h, popupMenu, cache})`. More in [chem.md](chem.md).

## Masses

- **Bio + Chem:** molfiles from Bio, then one call for all of them:
  `(await grok.functions.call('Chem:getProperties', {molecules: DG.Column.fromStrings('m', molfiles), selected: ['MW']})).col('MW')`
  (average mass, 10-15 ms for 2-11 molecules). `Chem:getMolecularFormula({molecule})` gives the formula.
- **Helm's editor** computes formula and MW from the monomer library without Chem, synchronously: see [helm.md](helm.md#properties).
  The two agree: 1202.507 and 1202.507 for a linear 11-mer, 1120.265 and 1120.279 for a disulfide ring.
- **A shortened sequence:** take the region with the handler (`getRegion(0, n - 1 - k, name)` on a one-row column)
  and weigh it; each removed monomer lowers the mass by its residue (W 186.21, V 99.13, K 128.17, ...). Never cut
  sequence strings or keep your own monomer tables: HELM has rings, branches, chains and repeats.

## Drawing a sequence outside the grid

Bio's renderer is a function: `await grok.functions.call('Bio:fastaSequenceCellRenderer')` (also
`separatorSequenceCellRenderer`, `bilnSequenceCellRenderer`, `customSequenceCellRenderer`). It keeps its state on
the column of the cell, so take the cell from a grid over the table: `const grid = DG.Grid.create(df); const cell =
grid.cell(colName, grid.tableRowToGrid(row))`. Then `renderer.render(g, 0, 0, w, h, cell, cell.style)` on a canvas
of `w·dpr × h·dpr` with `g.scale(dpr, dpr)`: this renderer draws in the context's coordinates. **The first draw
for a column paints nothing** (it loads the monomer library); `await libHelper.awaitLoaded()`, draw, wait one
macrotask (`setTimeout`), draw again. Every later draw for that column is immediate. HELM: [helm.md](helm.md).

## Task → call → sample

Samples are in `public/packages/ApiSamples/scripts/domains/bio/`; the HELM ones in `.../domains/helm/`.

| Task | Call | Sample |
|---|---|---|
| Detect or tag a sequence column | `grok.data.detectSemanticTypes`, `semType` + `meta.units` | `macromolecule-columns.js` |
| Notation, alphabet, monomers, row as HELM | `seqHelper.getSeqHandler(col)` | `sequence-handler.js` |
| Region of every row | `sh.getRegion(start, end, name)`, `Bio:getRegion({sequence, start, end, name})` (position names, 1-based) | `sequence-region.js` |
| FASTA → HELM or separator | `sh.convert('helm')`, `Bio:convertNotation({table, sequence, targetNotation})` (adds the column) | `convert-sequence-notation.js` |
| Monomer records | `Bio:getMonomerLibHelper` → `getMonomerLib()` | `monomer-library.js` |
| One sequence → molecule, drawn | `Bio:toAtomicLevelSingleSeq`, `Chem:canvasMol` | `sequence-to-molecule.js` |
| Column → molecules | `Bio:getMolFromHelm`, `Bio:toAtomicLevelColumn` | `sequences-to-molecules.js` |
| Molfile with monomer atoms, synchronous | `getHelmToMolfileConverter`, `helmToAtomicLevelSingle` | `molfile-monomer-map.js` |
| MW and formula | Bio molfile → `Chem:getProperties` `['MW']`, `Chem:getMolecularFormula` | `sequence-molecular-weight.js` |
| Draw a FASTA sequence on a canvas | `Bio:fastaSequenceCellRenderer` | `render-sequence-outside-grid.js` |
| Composition, structure, properties panels | `Bio:compositionAnalysisWidget`, `Bio:toAtomicLevelPanel`, `Helm:propertiesWidget`, each `({sequence: DG.SemanticValue.fromTableCell(cell)})` → `DG.Widget` | `sequence-panels.js` |
| Identity and similarity to a reference | `Bio:sequenceIdentityScoring`, `Bio:sequenceSimilarityScoring` (add columns), `Bio:seqIdentity({seq, ref})` | `sequence-identity.js` |
| Rows containing a motif | `Bio:motifSearch({table, sequence, motif})` → new table | `motif-search.js` |
| One column per position | `Bio:splitToMonomersColumns({table, sequence})` → new table, semType `Monomer` | `split-to-monomers.js` |
| Multiple alignment | `Bio:alignSequences({sequenceCol, clustersCol: null})` (in-browser, 1-3 s) | `multiple-sequence-alignment.js` |
| WebLogo | `await df.plot.fromType('WebLogo', {sequenceColumnName})`, then dock it | `weblogo.js` |
| Sequence space | `Bio:sequenceSpaceTopMenu({table, molecules, methodName: 'UMAP', similarityMetric: 'Hamming', plotEmbeddings: true})` | `sequence-space.js` |
| Activity cliffs | `Bio:activityCliffs({table, molecules: <column>, activities, similarity, methodName, similarityMetric, preprocessingFunction})` | `sequence-activity-cliffs.js` |

## Accept every notation

Anything that needs HELM (or atoms, or monomers) accepts any `Macromolecule` column, not just HELM ones. Bio
converts:

```ts
const sh = (await getSeqHelper()).getSeqHandler(col);   // script: await grok.functions.call('Bio:getSeqHelper')
const helm = sh.getHelm(row);                          // any notation to HELM
```

- FASTA, separator and HELM are built into Bio.
- BILN and custom notations are read by **notation provider** plugins:
  `DG.Func.find({meta: {role: 'notationProviderConstructor'}})` lists the ones on the stand (SequenceTranslator
  registers one). Without a provider, `getSeqHandler` throws `Unexpected units ...`. Catch it, and tell the user
  which notation is not readable on this stand.
- Never branch on `col.meta.units` to parse values yourself: the handler is the one place that knows every notation
  and its tags (`separator`, `alphabet`).
- **Aligned columns (MSA)** have gaps (`aligned` tag `SEQ.MSA`, `sh.isMsa()`). A gap is a position whose original
  is empty, and `getSplitted(row).isGap(i)` is true for it; `getHelm(row)` writes it as `*`, which no monomer library
  has. Leave gaps out before building a molecule, a mass or anything per monomer, and keep them where the position
  matters (a per-position view). Checked on Bio 3.1 with the stand's `MSA.csv` sample.
- Try every kind on the stand: Bio's samples in `System:AppData/Bio/samples/` include `FASTA.csv`,
  `SEPARATOR_PT.csv`, `HELM.csv`, `BILN.csv` (through its provider), `MSA.csv` and `FASTA_UN_MSA.csv` (aligned),
  `FASTA_RNA.csv`, `HELM_cyclic.tsv` and `HELM-non-linear.csv`.
- Whole column: `sh.convert('helm')` gives a new column, not added to the table.

Sample: `public/packages/ApiSamples/scripts/domains/bio/any-notation-to-helm.js`.

## Monomers and atoms, linked: hover highlighting

In a grid, after **Bio | Transform | To Atomic Level** with highlighting, hovering a monomer in the sequence cell
highlights its atoms in the molecule cell. That is Bio's mechanism, and anything that links monomers to atoms
reuses it instead of computing highlights itself:

- `await grok.functions.call('Bio:toAtomicLevelColumn', {table, sequence, nonlinear, highlight: true})` adds the
  molecule column and links it. Checked on a stand:
  - the sequence column's `temp['MonomerHoverLinks']` gets a link;
  - the molecule column's `temp['substruct-providers']` gets the provider that Chem's renderer draws highlights
    from;
  - the molecule column gets the tags `.sequence-src-col`, `.sequence-src-layout` and
    `.sequence-src-highlight-monomers`.
- The public pieces: `buildMonomerHoverLink(seqCol, molCol, monomerLib, seqHelper)` and `execMonomerHoverLinks`
  in `public/libraries/bio/src/monomer-works/monomer-hover.ts`, and the substructure providers in
  `@datagrok-libraries/chem-meta` (`addSubstructProvider`, `setMonomerHover`). Monomer maps come from Bio's
  assembler per row, on demand.
- The link connects two columns of one table, **within one grid**: `execMonomerHoverLinks` looks the molecule column
  up in the grid of the hovered sequence cell, and Chem's renderer matches the page's hovered monomer
  (`getMonomerHover()` in `@datagrok-libraries/chem-meta`) by table id and grid row. Checked on a stand (2026-12):
  - a `DG.GridCellWidget` passes the mouse to Helm's renderer, but hovering it highlights the molecule in the grid
    its cell came from, not in a drawing beside it; and Helm's layout per HELM value is shared with that grid, so a
    widget over the table view's cell breaks hover in the user's grid (checked on a stand, 2026-12-11);
  - what works outside the table view (cards, panels): a one-row table holding the sequence, linked by
    `Bio:toAtomicLevelColumn({table, seqCol, sequence, nonlinear: false, highlight: true})` (the linear layout gives
    the molfile `toAtomicLevelSingleSeq` gives, rings included), a one-row `DG.Grid` over it showing the sequence
    with the molecule column hidden, and the molecule drawn by a `GridCellWidget` over that hidden cell;
  - Bio redraws the grid's own (hidden) molecule cell, not your widget, when the hover changes and when the hovered
    monomer's atoms arrive. That redraw fires the grid's `onCellRendered` for the molecule column: follow it and
    redraw your widget when the hovered position or its readiness (`getSubstruct()` no longer undefined) changed,
    only then, since your widget drawing that cell fires the event too. No timer or polling is needed;
  - one linked table per card, not per value: a table shared by the cards of a value keeps every card grid's renderer
    state (Helm's renderer back subscribes to the table and to page-wide events) until the table's columns are
    removed. Measured: after 150 card grids over one table, 50 value changes took 58 ms instead of 1 ms. Linking
    costs one `toAtomicLevelColumn` per card built (about 12 ms, asynchronous); remove the table's columns when the
    card goes, which ends the renderer state and Bio's link;
  - set `.sequence-src-highlight-monomers` to `false` on the molecule column for a plain molecule at rest.
  - `buildMonomerHoverLink` (the library) links columns you supply, but importing it bundles the GPL HELM engine
    (`@datagrok-libraries/hwe`): call `Bio:toAtomicLevelColumn` instead.
  - sample: `public/packages/ApiSamples/scripts/domains/bio/monomer-hover-outside-grid.js` (a one-row table and grid,
    the hidden molecule drawn by a widget, the redraw, and the release).
  Confirm on the stand with a real mouse (`stand-eval --hover`, or a BDD step that moves `page.mouse`), plus
  screenshots. (Found and measured by the HELM highlighting trial, 2026-12.)

## Known issues to work around (Bio 3.1, checked by trials on a stand, 2026-12)

Report them to the Datagrok team. Work around them in your plugin, and say where in the plugin's notes.
- `Bio:importFasta` drops the last character of the last sequence when the text has no final newline.
- Converting separator notation with bracketed monomers (`M-K-[meA]`) to HELM doubles the brackets
  (`[[meA]]`). Strip the extra pair before using the HELM.
- `*` in FASTA or separator columns is not treated as a gap (`-` is), so such rows fail to convert.
- `getRegion` drops every HELM connection, even when both ends stay in the region. It also turns an RNA into a
  PEPTIDE chain of separate sugars, bases and phosphates, and merges several chains into one: use it on single
  peptide chains only.
- The npm typings of `@datagrok-libraries/bio` can lag Bio on the stand (`ISeqGraphInfo` has `chainIds` and
  `errors` on the stand, not in the typings). Check a member on the stand before relying on it.
- Adding or updating columns next to a sequence column leaves 7-8 page listeners from Bio's alignment header each
  time. Count this against your leak check's baseline; it is not yours.

## FASTA files

Bio opens and saves FASTA files. A plugin that reads a FASTA-like format can build on it:

- `await grok.functions.call('Bio:importFasta', {fileContent: text})` returns a list with one table. Its columns are
  the header (description) as one string column, and the sequence as a detected `Macromolecule` column (FASTA,
  alphabet detected). It joins wrapped sequence lines, and reads 50,000 records in well under a second.
  - **Trap (Bio 3.1, checked on a stand 2026-12-10):** text that does not end with a newline loses the last
    character of its last sequence (`>P1\nACDEFG` reads as `ACDEF`). Append `'\n'` when the text does not end
    with one.
  - It keeps a header whole: split `>ID|key=value` yourself.
- `Bio:saveAsFasta` is the "Save as FASTA" exporter (role `fileExporter`). It writes the chosen ID columns joined
  into the header, without key names.
- Test any reused parser with the edge cases of your format: no final newline, Windows line ends, empty records,
  very long lines.

## Traps

1. **`Bio:activityCliffs` needs the column object for `molecules`**, although its signature says `string`. With the
   column name it returns at once and adds nothing. Its `preprocessingFunction` is
   `DG.Func.find({package: 'Bio', name: 'macromoleculePreprocessingFunction'})[0]`. Closing the view right after
   the call logs a `TypeError` from its unfinished initialisation (`public/libraries/ml/src/viewers/activity-cliffs.ts`, `view` is null).
2. Functions differ in whether they add their result to the table: `convertNotation`, `toAtomicLevelColumn`,
   the scoring functions, `alignSequences` and `splitToMonomersColumns` (its position columns) add theirs;
   `getMolFromHelm`, `Bio:getRegion`, `sh.convert`, `sh.getRegion` and `motifSearch` do not. Check
   `df.col(result.name)` before adding.
3. `getRegion` joins positions into a **linear** sequence: a ring's connections are dropped.
4. Panels need a semantic value made from a **table cell**; `DG.SemanticValue.fromValueType(v, 'Macromolecule',
   'helm')` makes `Helm:propertiesWidget` throw. Sequence space and activity cliffs add their plot to the
   **current table view**: open it first.
5. Short separator sequences are not detected: tag them yourself.
6. A missing monomer is `undefined`, not `null`; test with `!monomer`.
7. Renderers paint nothing on the first draw for a column (see above), and throw "Grid cell renderer back store
   (GridColumn or Column) not found" for a value-only `DG.GridCell.fromValue` (they need the cell's column).
8. Conversion to a molecule **throws** for a sequence it cannot build ("No structure generated: unknown monomer
   PEPTIDE:NoSuchMonomer"): catch it per value in a viewer.
9. **GPL:** `public/libraries/bio/src/utils/macromolecule/utils.ts` (splitters, `StringListSeqSplitted`) and
   `.../helm/consts.ts` import `@datagrok-libraries/hwe` (GPL-3.0-only) at runtime; a value imported from them
   can put hwe in your bundle. The helpers above and `import type` interfaces do not need them (Dendrogram imports
   `getSeqHelper`, and its bundle has no hwe). Prefer the handler's methods, which run inside Bio.
