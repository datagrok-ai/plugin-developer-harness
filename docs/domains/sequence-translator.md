# SequenceTranslator: oligonucleotides

SequenceTranslator (ST) works with modified oligonucleotides (siRNA, ASO). Its source is private; this guide
describes what it registers on the stand. It gives a plugin:

- **translation** of a sequence between HELM and vendor codes (Axolabs, BioSpring, Mermade12), and between
  those codes directly;
- **validation** of a coded sequence, with the format detected;
- **monomer weights by code** from its oligo library;
- **strand linking**: sense and antisense molfiles into one duplex molfile;
- **apps**: Oligo Toolkit (Translator, Pattern and Structure tabs), each tab as its own app, and the PolyTool
  HELM and Markush enumerators;
- an `OligoNucleotide` semantic type with a renderer, panels (`Oligo-Nucleotide`, `Oligo Structures`) and
  actions, and PolyTool (custom notations to HELM, HELM enumeration). These were not tried here.

The codes and formats come from the oligo library the package reads (package setting `MonomersPath`). The
library shipped with ST, used on a stand that has no other, is in
`System:AppData/SequenceTranslator/monomers-sample/` (`formats-to-helm.json`, `codes-to-symbols.json`,
`monomer-lib.json`). Read those files to see which codes a format has.

## Task → function

| Task | Call | Sample |
|---|---|---|
| Translate between HELM and a format, or two formats | `SequenceTranslator:translateOligonucleotideSequence({sequence, sourceFormat, targetFormat})` → string | `public/packages/ApiSamples/scripts/domains/sequence-translator/oligo-translate.js` |
| Check a coded sequence | `SequenceTranslator:validateSequence({sequence})` → bool | `public/packages/ApiSamples/scripts/domains/sequence-translator/oligo-validate.js` |
| Weight of each code | `SequenceTranslator:getCodeToWeightsMap()` → `{code: weight}` | `public/packages/ApiSamples/scripts/domains/sequence-translator/oligo-weights.js` |
| Duplex molfile from two strand molfiles | `SequenceTranslator:linkStrands({strands: {senseStrands: [mol], antiStrands: [mol]}})` → V3000 molfile | `public/packages/ApiSamples/scripts/domains/sequence-translator/oligo-link-strands.js` |
| Open an app | `grok.shell.addView(await grok.functions.call('SequenceTranslator:oligoToolkitApp'))` | `public/packages/ApiSamples/scripts/domains/sequence-translator/oligo-apps.js` |
| Load the oligo library | `await grok.functions.call('SequenceTranslator:getTranslationHelper')` | used in the validate and weights samples |

Format names: `HELM`, `Axolabs`, `BioSpring`, `Mermade12`. Example, the same oligo in each:
`AfsCfsUfacgu` (Axolabs), `2*3*16785` (BioSpring), `ijLEFGH` (Mermade12); its HELM is one `RNA1` chain of
2'-fluoro (`[fR]`) and 2'-O-methyl (`[25r]`) nucleotides with phosphorothioate (`[sp]`) links (the translate
sample shows it).

Apps: `oligoToolkitApp`, `oligoTranslatorApp`, `oligoPatternApp`, `oligoStructureApp`, `ptEnumeratorChemApp`
return a view you add; `ptEnumeratorHelmApp` opens the PolyTool HELM Enumeration dialog itself.

## Structures

ST's only public sequence-to-molfile function, `getMolfileFromGcrsSequence(sequence, invert)`, reads GCRS codes,
and **the shipped library has none**: on the stand it throws "Cannot convert undefined or null to object" for any
input. Use it only with a library that has a `GCRS` format. The working route is through Bio and Chem:

```ts
const helm = await grok.functions.call('SequenceTranslator:translateOligonucleotideSequence',
  {sequence: 'ACGTACG', sourceFormat: 'BioSpring', targetFormat: 'HELM'});
const molfile = await grok.functions.call('Bio:toAtomicLevelSingleSeq', {sequence: helm});
await grok.functions.call('Chem:canvasMol', {x: 0, y: 0, w, h, canvas, molString: molfile, scaffoldMolString: ''});
```

Bio builds atoms from **its** monomer library, which has the natural nucleotides but not ST's modified ones:
`[fR]` or `[25r]` fail with "No structure generated: unknown monomer RNA:fR". Sequences to molecules, monomer
libraries and masses of whole sequences are in [bio.md](bio.md) and [helm.md](helm.md).

## Traps

1. **`validateSequence` and `getCodeToWeightsMap` throw "Monomer lib wrapper not loaded"** until ST has loaded
   its library. Call `getTranslationHelper` (or `translateOligonucleotideSequence`)
   once first; later calls are cheap.
2. **An unknown code does not fail a translation:** it becomes a `<?>` monomer in the HELM (`AfsXXfacgu`
   translates without an error). Validate first, or check the result for `<?>`.
3. **Unsupported directions throw** `ST: unsupported translation direction X -> Y`: `Nucleotides`, `GCRS` and
   `LCMS` are not targets, although the Translator app shows a Nucleotides row.
4. **`validateSequence` is for coded formats only:** it returns false for HELM.
5. **`getCodeToWeightsMap` has one weight per code across all formats.** Codes that several formats use (`A`,
   `C`, `G`, `T`, ...) keep one of their weights. Weights are monomer weights, not a sequence mass; do
   not parse a notation by hand to add them up.
6. **`linkStrands` takes V3000 molfiles,** one per strand; it turns the antisense strands around and returns one
   V3000 molfile.
7. **Friendly names collide:** `getMolfileFromGcrsSequence` is registered with the friendly name
   `validateSequence`. Call by the JS name.
8. App functions do not add their view: `grok.shell.addView(view)`.

Verified on the local stand with SequenceTranslator 1.12.0, Bio 3.1 and Chem 2.1.
