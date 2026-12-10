# Chemistry, biology and curves

Most Datagrok plugins work with molecules or sequences. Chem, Bio, Helm, Peptides and SequenceTranslator
provide that, but their source is private. They are installed on stands and published to npm, and every
function they register can be called from any plugin. These guides describe what to call, as a user of the
stand sees it. The samples under `public/packages/ApiSamples/scripts/domains/` run each call.

| Guide | Use it for |
|---|---|
| [chem.md](chem.md) | molecules: notations, drawing, properties, descriptors, fingerprints, search, sketchers, reactions, the chemical engine |
| [bio.md](bio.md) | sequences: macromolecule columns and notations, the sequence handler, monomer libraries, sequences to molecules |
| [helm.md](helm.md) | HELM: drawing outside the grid, the HELM editor and input, properties, splitting and joining |
| [peptides.md](peptides.md) | peptide SAR analysis |
| [sequence-translator.md](sequence-translator.md) | oligonucleotides: translation between formats, structures, oligo masses |
| [curves.md](curves.md) | fitted and plotted curves: the JSON format, the grid renderer, drawing one curve anywhere (Curves is public) |

## Rules for all of them

1. **Call, don't reimplement.** If a plugin has a function for it, call that function:
   `await grok.functions.call('Bio:seq2atomic', {...})`. To find a function, run
   `node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg <Plugin or text>`.
2. **Use the exact JS name** (the probe's `call`), not the friendly name: some friendly names are shared.
3. **Use the public helper libraries** where they exist:
   - `@datagrok-libraries/bio` for sequence handlers, monomer libraries and the HELM helper;
   - `grok.chem` in the JS API for common chemistry.

   They call the same plugin functions, with types.
4. **Check that the plugin is on the stand** before relying on it, and say so to the user when it is not:
   `DG.Func.find({package: 'Bio', name: 'seq2atomic'}).length > 0`.
5. **Never bundle chemistry or HELM engines** (RDKit, OpenChemLib, a HELM editor) into your plugin. The plugins
   already load them once for everyone, and pick the engine by their settings.
6. **Test against the plugins on the stand.** List them in `package.json` `grok.testDependencies`.
