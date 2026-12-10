// Leak check for a viewer: adds and closes it N times on one table view, then reports what is left, beside
// a baseline viewer that went through the same loop. arg: JSON
//   {"viewer": "My viewer", "table": "System:DemoFiles/demog.csv", "cycles": 20, "baseline": "Histogram",
//    "setup": "<optional JS run once after the table opens, with df and tv in scope>",
//    "during": "<optional JS run in each cycle while the viewer is open, with df, tv and viewer in scope>"}
//   e.g. "during": "df.currentRowIdx = 5; df.selection.setAll(true);" moves rows and selects while it is open
//   node scripts/stand-eval.mjs <alias> scripts/probes/leak-check.js --arg '{"viewer": "My viewer"}'
// Read the delta: u2 scopes, timers and listeners and debug.diff must stay 0, DOM nodes must not grow more than the
// baseline's, and pageLeftovers (listeners on window, document or attached elements, and ResizeObservers, added in
// the loop and never removed) must match the baseline's; their stacks say who added them. A closed JsViewer currently stays in DG.Widget.getAll() (+1 per close) and keeps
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

const during = opts.during ?
  new Function('df', 'tv', 'viewer', 'grok', 'ui', 'DG', `return (async () => { ${opts.during} })();`) : null;
async function cycle(type) {
  const v = tv.addViewer(type);
  await until(() => v.root.isConnected, `${type} shown`);
  await sleep(300);
  if (during)
    await during(df, tv, v, grok, ui, DG);
  v.close();
  await until(() => !v.root.isConnected, `${type} closed`);
  await sleep(50);
}

async function run(type) {
  await cycle(type); // warm-up: first load and first-use caches are no leak
  await sleep(500);
  const before = {...counts(), ...listenerCounts()};
  const liveBefore = new Set(live.keys());
  const observersBefore = new Set(observers);
  const snap = DG.U2?.debug?.snapshot?.();
  const t0 = performance.now();
  for (let i = 0; i < N; i++)
    await cycle(type);
  await sleep(1000);
  const after = {...counts(), ...listenerCounts()};
  const leaked = snap ? DG.U2.debug.diff(snap) : null;
  // a listener on an element that left the page goes with it: count those on window, document and attached nodes
  const alive = (v) => {
    const t = v.target.deref();
    return t != null && (t === window || t === document || (t instanceof Node && t.isConnected));
  };
  const newListeners = [...live.entries()].filter(([fn, v]) => !liveBefore.has(fn) && alive(v))
    .map(([, v]) => `${v.type} @ ${v.at}`);
  const newObservers = [...observers].filter((o) => !observersBefore.has(o)).map((o) => o.at);
  return {cycles: N, ms: Math.round(performance.now() - t0), delta: delta(before, after),
    pageLeftovers: {listeners: newListeners.length, resizeObservers: newObservers.length,
      listenersByOrigin: groups(newListeners), resizeObserversByOrigin: groups(newObservers)},
    u2Leftovers: leaked && {total: leaked.total, scopes: leaked.scopes.length, timers: leaked.timers.length,
      listeners: leaked.listeners.length,
      first: [...leaked.scopes, ...leaked.timers, ...leaked.listeners].slice(0, 5)
        .map((r) => ({label: r.label, name: r.name, kind: r.kind, stack: r.stack?.split('\n').slice(0, 3).join(' | ')}))}};
}

// page-level listeners and observers the loop adds and does not remove, grouped by where they were added; the
// platform's own JsViewer host adds some per viewer too, so read the stacks before blaming the plugin
const live = new Map();
const where = () => (new Error().stack ?? '').split('\n').slice(2)
  .filter((l) => !/addEventListener|_addEventListener|js-api\.js/.test(l)).slice(0, 3).map((l) => l.trim()).join(' | ');
const origAdd = EventTarget.prototype.addEventListener;
const origRemove = EventTarget.prototype.removeEventListener;
EventTarget.prototype.addEventListener = function(type, fn, o) {
  live.set(fn, {type, at: where(), target: new WeakRef(this)});
  return origAdd.call(this, type, fn, o);
};
EventTarget.prototype.removeEventListener = function(type, fn, o) {
  live.delete(fn);
  return origRemove.call(this, type, fn, o);
};
const OrigRO = window.ResizeObserver;
const observers = new Set();
window.ResizeObserver = class extends OrigRO {
  constructor(cb) { super(cb); this.at = where(); observers.add(this); }
  disconnect() { observers.delete(this); return super.disconnect(); }
};
const listenerCounts = () => ({resizeObservers: observers.size});
const groups = (entries) => Object.entries(entries.reduce((m, e) => (m[e] = (m[e] ?? 0) + 1, m), {}))
  .sort((a, b) => b[1] - a[1]).slice(0, 8).map(([at, n]) => ({n, at}));

DG.U2?.debug?.enable?.({stacks: true, orphanSeconds: 0});
const result = {viewer: await run(opts.viewer), baseline: {name: opts.baseline ?? 'Histogram',
  ...(await run(opts.baseline ?? 'Histogram'))}, u2UsageReports: DG.U2?.Usage?.reports?.() ?? null};
DG.U2?.debug?.disable?.();
EventTarget.prototype.addEventListener = origAdd;
EventTarget.prototype.removeEventListener = origRemove;
window.ResizeObserver = OrigRO;
tv.close();
grok.shell.closeTable(df);
return result;
