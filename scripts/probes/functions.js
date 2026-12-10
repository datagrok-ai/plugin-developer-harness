// What functions exist on the stand, including those of plugins whose source you cannot read.
// arg: a package name ("Bio"), "Package:text" ("Chem:similar"), or any text to search in names and
// descriptions ("helm", "fingerprint"). Prints each function's call name, inputs, output, role and description.
//   node scripts/stand-eval.mjs <alias> scripts/probes/functions.js --arg Bio
const query = (arg ?? '').trim();
const [pkgPart, textPart] = query.includes(':') ? query.split(':', 2) : [null, query];
const all = DG.Func.find({});
const packages = new Set(all.map((f) => f.package?.name).filter((n) => n));
const pkg = pkgPart ?? (packages.has(query) ? query : null);
const text = (pkgPart ? textPart : pkg ? '' : query).toLowerCase();
const param = (p) => `${p.name}: ${p.propertyType}${p.semType ? ` {${p.semType}}` : ''}`;
const found = all.filter((f) => (!pkg || f.package?.name === pkg) &&
  (!text || [f.name, f.friendlyName, f.description].some((s) => (s ?? '').toLowerCase().includes(text))));
return {
  query, matches: found.length,
  functions: found.slice(0, 300).map((f) => ({
    call: `${f.package?.name ?? ''}:${f.name}`,
    friendlyName: f.friendlyName !== f.name ? f.friendlyName : undefined,
    inputs: f.inputs.map(param).join(', '),
    output: f.outputs.map(param).join(', ') || undefined,
    role: f.options?.['role'] || undefined,
    description: (f.description ?? '').slice(0, 160) || undefined,
  })),
};
