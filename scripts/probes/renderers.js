// The cell renderers registered on the stand: which plugin provides each, for which cell type and column tags.
// arg (optional): text to filter by ("fit", "helm", "Molecule").
//   node scripts/stand-eval.mjs <alias> scripts/probes/renderers.js --arg helm
const text = (arg ?? '').toLowerCase();
const renderers = DG.Func.find({meta: {role: 'cellRenderer'}}).map((f) => ({
  call: `${f.package?.name ?? ''}:${f.name}`,
  name: f.friendlyName,
  cellType: f.options?.['cellType'] ?? null,
  columnTags: f.options?.['columnTags'] ?? null,
}));
return renderers.filter((r) => !text || JSON.stringify(r).toLowerCase().includes(text));
