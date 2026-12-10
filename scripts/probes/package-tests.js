// Runs a plugin's package tests inside the stand's page, the way grok test does, when grok test itself cannot start
// a browser. The plugin must be published (grok publish <alias>). arg: JSON {"package": "Myplugin", "category": "...",
// "test": "..."} (category and test optional; a category is a prefix).
//   node scripts/stand-eval.mjs <alias> scripts/probes/package-tests.js --arg '{"package": "Myplugin"}' --timeout 900
const opts = JSON.parse(arg ?? '{}');
const params = {};
if (opts.category)
  params.category = opts.category;
if (opts.test)
  params.test = opts.test;
const df = await grok.functions.call(`${opts.package}:test`, params);
if (!df)
  throw new Error(`${opts.package}:test returned nothing: is the plugin published, with a package-test.ts?`);
const rows = [];
for (let i = 0; i < df.rowCount; i++) {
  const get = (name) => df.col(name)?.get(i);
  rows.push({category: get('category'), name: get('name'), success: get('success'), skipped: get('skipped'),
    ms: get('ms'), result: String(get('result') ?? '').slice(0, 300)});
}
const failed = rows.filter((r) => !r.success && !r.skipped);
return {package: opts.package, passed: rows.filter((r) => r.success && !r.skipped).length,
  skipped: rows.filter((r) => r.skipped).length, failed: failed.length, failures: failed};
