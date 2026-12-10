# Peptides: peptide SAR analysis

Peptides finds which monomer at which position drives activity in a table of aligned peptides. Its source is
private; this guide describes what it registers on the stand. It gives a plugin:

- the **SAR dialog** (`Bio | Analyze | SAR...`) and the **Peptides panel** of a sequence column, both of which
  start the full analysis when the user confirms;
- **SAR viewers** that also work on their own, with no analysis started: `Sequence Variability Map`,
  `Most Potent Residues` (verified), and `Sequence Mutation Cliffs`, `Logo Summary Table`,
  `Sequence Position Statistics`, `Active peptide selection`, `Peptide Generation` (registered, not tried alone);
- the `Peptides` view (an app landing page) and the `Peptide SAR` demo.

Peptides needs Bio (it draws sequence logos with Bio's WebLogo).

## What a table needs

A **Macromolecule** column (any notation Bio reads: FASTA, separator, HELM) and at least one **numeric activity**
column. A table you read yourself has no semantic types yet:

```ts
const df = await grok.dapi.files.readCsv('System:AppData/Peptides/aligned.csv'); // ID, IC50, AlignedSequence
await df.meta.detectSemanticTypes();                                            // AlignedSequence → Macromolecule
```

Peptides ships `aligned.csv` (647 aligned FASTA peptides), `aligned_2.csv` and `aligned_3.csv` in
`System:AppData/Peptides/`.

## Task → function

| Task | Call | Sample |
|---|---|---|
| Open the SAR dialog for the current table | `await grok.functions.call('Peptides:peptidesDialog')` | `public/packages/ApiSamples/scripts/domains/peptides/peptides-sar-dialog.js` |
| The SAR launch panel in your own UI | `Peptides:peptidesPanel({col})` → `DG.Widget`, dock or embed `widget.root` | `public/packages/ApiSamples/scripts/domains/peptides/peptides-panel.js` |
| SAR viewers without an analysis | `await df.plot.fromType('Most Potent Residues')`, `setOptions({activityColumnName, activityScaling})` | `public/packages/ApiSamples/scripts/domains/peptides/peptides-sar-viewers.js` |
| Open the Peptides landing view | `grok.shell.addView(await grok.functions.call('Peptides:Peptides'))` | (registered, not tried) |
| A full analysis on demo data | `await grok.functions.call('Peptides:macromoleculeSarFastaDemo')` | (verified by a probe) |

SAR viewer options (both viewers): `sequenceColumnName`, `activityColumnName`, `activityScaling`
(`none`, `lg`, `-lg`), `activityTarget` (`High`, `Low`), `minActivityDelta`, `maxMutations`. The Sequence
Variability Map adds `colorColumnName`, `colorAggregation`, `valueColumnName`, `valueAggregation` and more; list
them with `viewer.getProperties()`.

## What is not possible from outside

- **No registered function starts the SAR analysis on your table with columns you choose.** The analysis entry
  point is internal to the plugin. Your options:
  1. open the dialog (the user checks the columns and clicks OK);
  2. embed the panel (the user clicks **Launch SAR**);
  3. use the viewers on their own, which covers most read-outs (position × monomer statistics, most potent
     residues, mutation cliffs) without starting anything.

  Clicking the panel's button from code does start the analysis (seen on the stand), but that is UI
  automation, not an API: it breaks when the panel changes.
- `macromoleculeSarFastaDemo` starts a full analysis, but only on Peptides' own demo table.
- There is no function that returns the analysis results as data; read them from the viewers.

## Traps

1. **The analysis changes your table:** it adds a scaled `Activity` column, one column per position (`1`, `2`,
   ...), cluster columns when clusters are generated, a `settings` table tag, and several viewers. Run it on a
   copy (`df.clone()`) if the original must stay as it was. The standalone viewers change nothing.
2. **A SAR viewer takes a column with "activity" in its name, or else the first numeric column**, as the activity.
   On `aligned.csv` that is `ID`. Always set `activityColumnName`.
3. **`tv.addViewer('Most Potent Residues', {activityColumnName: ...})` throws "Property not found":** the
   viewer is created asynchronously. `await df.plot.fromType(type)`, then `setOptions`, then `tv.addViewer(viewer)`.
4. **`peptidesDialog` works on `grok.shell.t`** (the current table): add the table view first. With no
   Macromolecule or no numeric column it shows a warning and opens nothing. It returns nothing; look the dialog up
   by its title, `Analyze Peptides`.
5. **Friendly names collide:** `Peptides` (the view) and `peptidesPanel` are both "Peptides"; the dialog's is
   "Bio Peptides". Call by the JS names above.
6. For IC50-like activities (lower is better) the sample uses `activityScaling: '-lg'`, so higher means more
   potent and the means read as pIC50.

Verified on the local stand with Peptides 1.28 and Bio 3.1.
