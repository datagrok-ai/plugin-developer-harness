# Chem: molecules, reactions and the chemical engine

Chem is Datagrok's chemistry plugin. Its source is private; it is installed on stands and published to npm as
`@datagrok/chem`, and every function it registers can be called from any plugin. It gives a plugin notation
conversion, drawing, properties, descriptors, fingerprints, similarity and substructure search, sketchers for
molecules and reactions, info panels, analyses (chemical space, scaffolds, R-groups, MMP, activity cliffs) and the
**chemical engine**: Crux by default (a Rust port of RDKit 2026.03, in wasm) or RDKit.js, chosen by Chem's settings.
Every call below was run on a local stand with a debug build of Chem (it reports version `admin`) in Crux mode,
on 2026-12-10, unless it says otherwise. `getChemModule` needs Chem 2.1.0 or later, `reactionSketcherWidget` 2.2.0.

Help has the developer view of the same API: `help/develop/domains/chem/cheminformatics.md`. The user's view of
what Chem does is in `help/datagrok/solutions/domains/chem/`.

## How to call it

- **Async, by the JS name:** `await grok.functions.call('Chem:getProperties', {molecules: col, selected: ['MW']})`.
  Parameter names are the registered ones; see them with
  `DG.Func.find({package: 'Chem', name: 'getProperties'})[0].inputs.map((p) => p.name)`.
- **Sync, from sync code** (a renderer, a comparer). Only functions not declared `async` work this way (the table
  marks them S); an async one throws `Cannot execute "Chem:InchiToMol" synchronously since it is marked as
  asynchronous`. Chem must already be loaded: await one Chem call first (see Traps).
  ```js
  const convert = DG.Func.find({package: 'Chem', name: 'convertMolNotation'})[0]; // find once
  const smarts = convert.prepare({molecule, sourceNotation: 'smiles', targetNotation: 'smarts'}).callSync()
    .getOutputParamValue();
  ```
- **`grok.chem` (js-api)** wraps a few of them: `convert`, `checkSmiles`, `isSmarts` (sync, through
  `convertMolNotation`, `isSmiles`, `isSmarts`), `searchSubstructure` (returns the BitSet), `getSimilarities`,
  `findSimilar`, `diversitySearch`, `descriptors`/`descriptorsTree` (`chemDescriptors`, `chemDescriptorsTree`),
  `canvasMol`, `drawMolecule`, `mcs`/`rGroup` (Python scripts `FindMCS`/`FindRGroups`), `DG.chem.Sketcher`.
  `grok.chem.svgMol` draws with OpenChemLib, not with Chem's engine. `grok.chem.sketcher(...)` is legacy and shows
  an empty sketcher: use `new DG.chem.Sketcher()`.
- **Check presence** before relying on a recent function, and tell the user when it is missing:
  `DG.Func.find({package: 'Chem', name: 'getChemModule'}).length > 0` (needs Chem 2.1.0 or later).
- **No typed API on npm.** The `@datagrok/chem` tarball has `src/package.g.ts` (every function with its annotations;
  `async` ones are async) but no `.d.ts` or `package-api.ts`. Write a small typed wrapper in your plugin:
  ```ts
  export async function chemProperties(molecules: DG.Column, selected: string[]): Promise<DG.DataFrame> {
    return grok.functions.call('Chem:getProperties', {molecules, selected});
  }
  ```
- **Tests:** list Chem in `package.json` → `"grok": {"testDependencies": ["@datagrok/chem"]}`, not in dependencies.

## The chemical engine rule

Prefer a Chem function for every value it offers (`Chem:getProperties` and the others). Use the engine module only
for what no function gives, for example a monoisotopic mass (`get_descriptors()`'s `exactmw`). Say so in the
plugin's notes, since that code depends on the engine's API.

**Never bundle or load RDKit (`@rdkit/rdkit`, `RDKit_minimal.js`) or another chemistry wasm, and never call
`Chem:getRdKitModule`.** For whole operations call Chem's functions. For molecule-level work, get Chem's engine:

```js
const engine = await grok.functions.call('Chem:getChemModule'); // RDKit.js-shaped: get_mol, get_qmol, ...
const mol = engine.get_mol(smiles);                             // null when the engine cannot read it
try { /* mol.get_smiles(), get_descriptors(), get_substruct_match(q), get_svg(w, h), get_morgan_fp(...) */ }
finally { mol?.delete(); }                                      // every object lives in wasm memory until deleted
```

Why: your results then match what Chem shows (Crux and RDKit 2024.09 can differ in stereo marks, atom order and
some fingerprints; not reproduced here); a second RDKit doubles download and memory; `getRdKitModule` always returns
RDKit's module (version `2024.09.1pre` on the stand) and is planned to go away with RDKit.js. Read which engine is in effect with `await grok.functions.call('Chem:chemicalEngine')`
(`'Crux'` or `'RDKit'`); Chem's settings are readable as
`DG.Func.find({package: 'Chem', name: 'chemicalEngine'})[0].package.settings` (`ChemicalEngine`, `Sketcher`,
`HighlightColor`, ...; verified as an admin only). From sync code use `Chem:getChemModuleSync`, and ask for it each
time instead of keeping it: it follows the setting, and in Crux mode it is RDKit's module until Crux has loaded
(not reproduced on the stand). `Chem:getCruxModule` is only for work that
must run on Crux whatever the setting. Type the module with `RDModule`/`RDMol` from `@datagrok-libraries/chem-meta`.

## Task → function

Samples are under `public/packages/ApiSamples/scripts/domains/chem/` (abbreviated `…/` below); each runs as is
on a stand. S = sync, A = async.

| Task | Function | | Sample |
|---|---|---|---|
| Convert one molecule (smiles, cxsmiles, smarts, cxsmarts, molblock, v3Kmolblock; source may be `unknown`) | `grok.chem.convert`, `convertMolNotation` | S | `…/convert-notation.js` |
| Convert a column (new column `<name>_molblock`) | `convertMoleculeNotation({molecule, targetNotation})` | A | `…/convert-notation-column.js` |
| Canonical SMILES, InChI, InChIKey, InChI → SMILES | `canonicalize`, `getInchis`, `getInchiKeys`, `InchiToMol` | S, A, A, A | `…/molecule-identifiers.js` |
| Validate input | `validateMolecules` (error text per row, null when valid), `validateMolecule`, `grok.chem.checkSmiles` | A, S, S | `…/validate-molecules.js` |
| Semantic type and units of a molecule column | `grok.data.detectSemanticTypes`, `DG.SEMTYPE.MOLECULE`, `DG.UNITS.Molecule` | A | `…/detect-molecule-column.js` |
| Draw on your canvas (scaffold highlight) | `canvasMol({x, y, w, h, canvas, molString, scaffoldMolString, options})` | S | `…/canvas-mol.js`, `…/mol-rendering-canvas.js` |
| A picture as an element | `drawMolecule({molStr, w, h})` → div; `grok.chem.drawMolecule` | S | `…/draw-molecule.js` |
| SVG markup by the engine | `getChemModule` → `mol.get_svg(w, h)` | A | `…/mol-svg.js` |
| Highlight or align scaffolds in a grid | column tags `.%chem-scaffold-highlight`, `.%chem-scaffold-align` | | `…/highlight-align-scaffolds.js` |
| MW, logP, formula... for a column | `getProperties({molecules, selected})`: `MW`, `HBA`, `HBD`, `LogP`, `LogS`, `PSA`, `Rotatable bonds`, `Stereo centers`, `Molecule charge`, `Molecular formula` | A | `…/chem-properties.js` |
| One molecule's property | `getChemPropertyFunction({name})` → `(smiles) => value`; `getMolecularFormula`; `getCLogP` | S | `…/molecule-properties.js` |
| RDKit descriptors as a table | `getDescriptors({molecules, selected})`; names from `chemDescriptorsTree` | A | `…/descriptors-column.js`, `…/descriptors.js` |
| Morgan fingerprints, Tanimoto | `getMorganFingerprint` (DG.BitSet), `getMorganFingerprints` (column of BitSets), `bitset.similarityTo` | S, A | `…/morgan-fingerprints.js` |
| Similarity to a query, as a table column | `similarityTo({table, molecules, query})`; `getSimilarities`, `findSimilar` | A | `…/similarity-to.js`, `…/similarity-scoring-*.js` |
| Substructure search → BitSet | `grok.chem.searchSubstructure` (`searchSubstructure` returns a column; `.get(0)` is the BitSet) | A | `…/substructure-search-smarts.js` |
| Diversity | `grok.chem.diversitySearch` (`getDiversities`) | A | `…/diversity-search.js` |
| Similarity and diversity viewers | `tv.addViewer('Chem Similarity Search')`, `'Chem Diversity Search'` | | `…/similarity-viewers.js` |
| Molecule-level engine work | `getChemModule`, `getChemModuleSync` | A, S | `…/chem-module.js`, `…/chem-module-sync.js` |
| Which engine | `chemicalEngine`, package `settings` | S | `…/chemical-engine.js` |
| Sketch a molecule | `new DG.chem.Sketcher()`, `setSmiles`, `onChanged`, `getSmiles`/`getMolFile`, `await sketcherReady()` | | `…/sketcher.js` |
| Chem's panels in your UI | `structure2d({molecule})`, `properties`/`drugLikeness`/`toxicity({smiles: DG.SemanticValue})` → `DG.Widget` | S | `…/chem-widgets.js` |
| Standardize (neutralize, main fragment, tautomer) | `Curate({data, molecules, ...flags})` → adds `curated_molecule` | A | `…/curate-molecules.js` |
| 3D: one molblock, conformers | `embed3d({molecule})`; `GenerateConformers({molecule, num_conformers, ...})` | A | `…/embed-3d.js`, `…/conformers.js` |
| Structural alerts, toxicity risks | `getStructuralAlerts({molecules, alerts})`, `getToxicityRisks({molecules, risks})` | A | `…/structural-alerts.js`, `…/toxicity-risks.js` |
| Element counts | `runElementalAnalysis({table, molecules})` | A | `…/elemental-analysis.js` |
| Join fragments at `[*:n]` | `molzip({molecules: ['A[*:1].B[*:1]', ...]})` | A | `…/molzip.js` |
| Run a one-reactant reaction SMARTS | `applyReaction({table, molecules, reaction, removeSaltsAndWater})` | A | `…/apply-reaction.js` |
| Reaction sketcher in your UI | `reactionSketcherWidget({reaction, template})` → widget: `value`, `onChanged`, `detach()` | A | `…/reaction-sketcher.js` |
| Show reactions; one large with its mapping | reaction SMILES column (semType `ChemicalReaction`); `reactionPanel({reaction})` | S | `…/reaction-rendering.js` |
| Reaction Sketcher and Reaction Enumerator apps | `reactionsApp`, `reactionEnumeratorApp` → view, `grok.shell.addView` | A | `…/reaction-apps.js` |
| Mixtures (Mixfile JSON) | semType `ChemicalMixture`; `mixtureWidget({mixture})` | A | `…/mixture.js` |
| SDF out and in | `toSdf({table, molecules, molBlockFormat})`, `importSdf({bytes})` → list of tables | A | `…/sdf-export-import.js` |
| Chemical space coordinates, clusters | `chemSpaceColumns({table, molecules, methodName, similarityMetric, ...})` → `{x, y, clusters, clusterMcs}` | A | `…/chem-space-columns.js` |
| Scaffold tree | `getScaffoldTree({data, ringCutoff, ...})` → JSON; viewer `'Scaffold Tree'` with `{treeEncode}` | A | `…/scaffold-tree.js` |
| Murcko scaffolds, Butina clusters | `MurckoScaffolds({data, smiles})`, `ButinaMoleculesClustering({data, molecules, distanceCutoff})` | A | `…/murcko-scaffolds.js`, `…/butina-clustering.js` |
| R-groups without Python | `rGroupDecomposition({df, molColName, core, rGroupName, rGroupMatchingStrategy: 'Greedy'})` | A | `…/rgroup-decomposition.js` |
| MCS per cluster without Python | `performClusterMCS({molCol, clusterCol: <the column>})` | A | `…/cluster-mcs.js` |
| Activity cliffs, matched molecular pairs | `activityCliffs({table, molecules, activities, similarity, methodName, similarityMetric})`, `mmpAnalysis({table, molecules, activities: [col], diffTypes, scalings, fragmentCutoff})` (open viewers on the current table view) | A | `…/activity-cliffs.js`, `…/mmp-analysis.js` |
| MCS, R-groups by Python | `grok.chem.mcs`, `grok.chem.rGroup` | A | `…/mcs.js`, `…/r-group.js` |
| Register your own molecule panel | `grok.functions.register` with a `Molecule` input | | `…/mol-panel.js` |

Also registered and called once on the stand (no sample): `FilterByCatalogs` (adds a bool column per catalog),
`removeWaterAndSaltsTopMenu` (adds `Desalted(<col>)`), `deprotect` (adds `deprotected(<col>)`), `Mutate` (table of
mutations), `getMpoProfileNames` (the stand's MPO profiles; scoring with `mpoScoreByProfile` was not tried).
Not in Chem: the Markush enumerator is in SequenceTranslator; sequence-to-molecule goes through Bio (Chem's
`getMacromoleculeAssembler` is Bio's backend; call Bio). Not verified offline: the `identifiers` panel shows
database ids that it looks up from outside services.

## Traps

- **Startup.** Right after the platform loads, a sync call throws `Cannot execute "Chem:convertMolNotation"
  synchronously, either the package is not loaded...` (seen in 1 of 3 fresh pages), and sync panels are built by
  the fallback engine until Crux has loaded (the Properties panel showed logP 1.13 instead of 1.31, Toxicity showed
  other content, `reactionPanel` drew nothing). Await `grok.functions.call('Chem:getChemModule')` once, for example in
  your package's `init`, before sync calls and panels.
- **Friendly name vs JS name.** `getProperties`, `addChemPropertiesColumns` and `biochemPropsWidget` are all
  "Chemical Properties"; `performClusterMCS` is "Cluster MCS". Call by the JS name.
- **Molfile vs SMILES.** Most inputs take either (the engine recognizes the format); `convertMolNotation` needs a
  `sourceNotation` (use `unknown` to let Chem decide) and throws when source and target are the same. It does not
  throw on bad input: a bad SMILES gives a molblock titled `Malformed` with no atoms, a bad molblock gives
  `MALFORMED_INPUT_VALUE`. Check the result, or validate first.
- **`delete()`** every molecule, query and reaction the module returns, in `finally`. `get_mol` returns `null` for
  unreadable input in both engines; check it. Crux's module lacks some RDKit.js calls (`get_inchi`, reaction
  drawing throw `not supported by Crux`): use Chem's functions (`getInchis`, `reactionPanel`) for those.
- **Results land in your table.** `Curate`, `MurckoScaffolds`, `ButinaMoleculesClustering` and `FilterByCatalogs`
  return an empty table and add their column to the input (`curated_molecule`, `scaffolds`, `cluster (Butina)`,
  `PAINS_A`). `applyReaction`, `similarityTo`, `convertNotation`, `chemSpaceColumns`, `rGroupDecomposition` and
  `runElementalAnalysis` add columns too; `rGroupDecomposition` also filters the table to the matches. Pass a
  clone when the user's table must stay as it is.
- **Odd signatures.** `performClusterMCS` declares `clusterCol` as `string` but needs the column; a name gives an
  empty column and a "Cluster MCS Error" balloon, without throwing. `getToxicityRisks` takes `mutagenicity`,
  `tumorigenicity`, `irritatingEffects`, `reproductiveEffects` (other names give an empty table), while
  `getStructuralAlerts` takes the output names (`PAINS`, `BMS`, ...). `getSimilarities` returns one column named
  `distances` that holds similarities (1 = identical). `runElementalAnalysis` returns column names. `toSdf`
  takes `molblock` or `v3Kmolblock`; other values are written into the SDF as an error text.
- **Semantic types.** Most column functions accept a column with no semantic type, but `getScaffoldTree` (and
  viewers) find the molecules by it: `await grok.data.detectSemanticTypes(df)` on a table you built.
- **Python-backed functions** need the stand's Python scripting container: `FindMCS`, `FindRGroups`,
  `FindRGroupsWithCore`, `CalculateLogD`, `IUPACName` (and `grok.chem.mcs`, `grok.chem.rGroup`). Prefer
  `performClusterMCS` and `rGroupDecomposition`, which run in the browser.
- **Big molecules.** Properties and `getCLogP` return empty or NaN for SMILES longer than 5,000 characters
  (molblocks are not limited); do not draw huge molecules per render, cache the picture.
- **Headless runs** log `WEBGPU ... failed, falling back` errors from `chemSpaceColumns`/activity cliffs; harmless.
  `performClusterMCS` logs a platform `Null check operator used on a null value` error; harmless.
