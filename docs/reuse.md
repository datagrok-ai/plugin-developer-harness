# Reuse before you write

Most of what a plugin needs already exists: in the platform, in a plugin installed on the stand, or in a public
library. Code that redoes it is slower to write and wrong in the corner cases the original handles. It also
drifts when the original changes: a hand-drawn molecule ignores the user's rendering settings, and a hand-parsed
HELM breaks on the next monomer library. So for every part of a feature, find what does it before writing
anything.

## Where to look, in order

1. **The domain guides**, for chemistry, sequences, HELM and curves: [domains/](domains/README.md). They name the
   function for each common task, with a sample that runs.
2. **ApiSamples:** `public/packages/ApiSamples/scripts/`. Look in `domains/` for the plugins, and in `ui/`, `grid/`,
   `data-frame/`, `events/` and `functions/` for the platform.
   ```bash
   grep -rl "<word>" public/packages/ApiSamples/scripts | head
   ```
3. **The stand:** every function of every installed plugin, including those whose source you cannot read.
   ```bash
   node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg Bio           # one plugin
   node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg helm          # by text
   node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg "Chem:similar"
   node scripts/stand-eval.mjs <alias> scripts/probes/renderers.js --arg fit           # cell renderers
   node scripts/stand-eval.mjs <alias> scripts/probes/semtypes.js --arg "System:AppData/Bio/samples/HELM.csv"
   ```
   `grok s functions list --host <alias> --filter "<text>"` lists server-side functions without a browser.
4. **Public plugins and libraries.** Look for a plugin that already does something similar
   ([examples.md](examples.md)), then grep:
   ```bash
   grep -rln "<api or function name>" public/packages public/libraries --include=*.ts | head
   ```
   - `public/libraries/` has the reusable parts: `bio`, `chem-meta`, `ml`, `math`, `statistics`, `utils`,
     `db-explorer`, `u2`, `test`.
5. **help**, for what a feature does from the user's side: `grep -rl "<word>" help/ | head`.

## Then try it on the stand

A function's name is not proof that it does what you need. Call it on the stand with real data before you build
on it:

```bash
cat > /tmp/try.js <<'JS'
const molfile = await grok.functions.call('Bio:seq2atomic', {seq: 'PEPTIDE1{A.C.D}$$$$', nonlinear: true});
return {ok: molfile.includes('V3000') || molfile.includes('V2000'), length: molfile.length};
JS
node scripts/stand-eval.mjs <alias> /tmp/try.js
```

Time it (`performance.now()`) when speed matters. Look at the screenshot (`--shot`) when it draws.

## Write the reuse plan

Before code, write in SPEC.md (or NOTES.md) one line per part:

| Part | Reused | Proof |
|---|---|---|
| draw the molecule | `Chem:canvasMol` on the card's canvas | `public/packages/Datagrid/src/cards/structure.ts`; tried on the stand |
| ... | | |
| (anything new) | **new code**: why nothing fits | what you searched |

A reviewer checks the code against this table. Anything the plugin computes or draws by hand while the platform
has a function for it counts as a defect.

## Calling other plugins

- By the exact JS name: `await grok.functions.call('Pkg:jsName', {paramName: value})`. The probe prints it as
  `call`. A friendly name can be shared by several functions.
- From synchronous code, or to check a function exists:
  `DG.Func.find({package: 'Chem', name: 'convertMolNotation'})[0]?.prepare({...}).callSync()`.
- **Check for the plugin** at the start of a feature. If it is missing, show the user a message that names it
  instead of failing obscurely: `DG.Func.find({package: 'Bio', name: '...'}).length > 0`.
- **Typed wrappers:** the private plugins do not ship their TypeScript API on npm. Write a small typed module in
  your plugin with the functions you call, their parameters and results, taken from the probe.
- **In package tests**, list the plugins your tests need in `package.json` under `grok.testDependencies`.
