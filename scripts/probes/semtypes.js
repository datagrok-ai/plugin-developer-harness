// How the stand types a table's columns: semantic type, units, and the tags plugins set on detection.
// arg: a file path on the stand ("System:AppData/Bio/samples/HELM.csv") or CSV text.
//   node scripts/stand-eval.mjs <alias> scripts/probes/semtypes.js --arg "System:DemoFiles/demog.csv"
const df = arg.includes('\n') ? DG.DataFrame.fromCsv(arg) : await grok.dapi.files.readCsv(arg);
await grok.data.detectSemanticTypes(df);
return {rows: df.rowCount, columns: df.columns.toList().map((c) => ({
  name: c.name, type: c.type, semType: c.semType || null, units: c.meta.units || null,
  tags: Object.fromEntries([...c.tags].filter(([k]) => !k.startsWith('.') || k.startsWith('.%'))),
  first: c.length ? String(c.get(0)).slice(0, 80) : null,
}))};
