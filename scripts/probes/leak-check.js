// Leak check for a viewer: adds and closes it N times on one table view, then reports what is left, beside
// a baseline viewer that went through the same loop. arg: JSON
//   {"viewer": "My viewer", "table": "System:DemoFiles/demog.csv", "cycles": 20, "baseline": "Histogram",
//    "setup": "<optional JS run once after the table opens, with df and tv in scope>"}
//   node scripts/stand-eval.mjs <alias> scripts/probes/leak-check.js --arg '{"viewer": "My viewer"}'
// Read the delta: u2 scopes, timers and listeners and debug.diff must stay 0, and DOM nodes must not grow
// more than the baseline's. A closed JsViewer currently stays in DG.Widget.getAll() (+1 per close) and keeps
// about 30 DOM nodes and listeners on the platform's side; compare against another JsViewer before blaming yours.
const opts = JSON.parse(arg ?? '{}');
const N = opts.cycles ?? 20;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, what, ms = 20000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms)
      throw new Error(`timed out: ${what}`);
    await sleep(25);
  }
}

const df = opts.table?.includes('\n') ? DG.DataFrame.fromCsv(opts.table) :
  await grok.dapi.files.readCsv(opts.table ?? 'System:DemoFiles/demog.csv');
await grok.data.detectSemanticTypes(df);
const tv = grok.shell.addTableView(df);
await sleep(1000);
if (opts.setup)
  await (new Function('df', 'tv', 'grok', 'ui', 'DG', `return (async () => { ${opts.setup} })();`))(df, tv, grok, ui, DG);

const counts = () => ({
  domNodes: document.getElementsByTagName('*').length,
  liveScopes: DG.U2?.debug?.liveCount?.() ?? null,
  liveWidgets: DG.Widget.getAll().length,
  u2Timers: DG.U2?.debug?.timers?.().length ?? null,
  u2Listeners: DG.U2?.debug?.listeners?.().length ?? null,
  heapMB: Math.round(performance.memory.usedJSHeapSize / 1e5) / 10,
});
const delta = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] == null ? null : Math.round((b[k] - a[k]) * 10) / 10]));

async function cycle(type) {
  const v = tv.addViewer(type);
  await until(() => v.root.isConnected, `${type} shown`);
  await sleep(300);
  v.close();
  await until(() => !v.root.isConnected, `${type} closed`);
  await sleep(50);
}

async function run(type) {
  await cycle(type); // warm-up: first load and first-use caches are no leak
  await sleep(500);
  const before = counts();
  const snap = DG.U2?.debug?.snapshot?.();
  const t0 = performance.now();
  for (let i = 0; i < N; i++)
    await cycle(type);
  await sleep(1000);
  const after = counts();
  const leaked = snap ? DG.U2.debug.diff(snap) : null;
  return {cycles: N, ms: Math.round(performance.now() - t0), delta: delta(before, after),
    u2Leftovers: leaked && {total: leaked.total, scopes: leaked.scopes.length, timers: leaked.timers.length,
      listeners: leaked.listeners.length,
      first: [...leaked.scopes, ...leaked.timers, ...leaked.listeners].slice(0, 5)
        .map((r) => ({label: r.label, name: r.name, kind: r.kind, stack: r.stack?.split('\n').slice(0, 3).join(' | ')}))}};
}

DG.U2?.debug?.enable?.({stacks: true, orphanSeconds: 0});
const result = {viewer: await run(opts.viewer), baseline: {name: opts.baseline ?? 'Histogram',
  ...(await run(opts.baseline ?? 'Histogram'))}, u2UsageReports: DG.U2?.Usage?.reports?.() ?? null};
DG.U2?.debug?.disable?.();
tv.close();
grok.shell.closeTable(df);
return result;
