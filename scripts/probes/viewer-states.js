// Takes a viewer through the sizes, data states and property values where layouts break, with a screenshot and a
// layout audit of each. Run it with --shots, so the pngs are saved, and read every one:
//   node scripts/stand-eval.mjs <alias> scripts/probes/viewer-states.js --shots <plugin>/screenshots/states \
//     --arg '{"viewer": "My viewer", "table": "System:DemoFiles/demog.csv"}'
// arg: JSON
//   viewer   the viewer's name, as in the viewer gallery
//   table    a file on the stand (default System:DemoFiles/demog.csv), or CSV text
//   select   rows selected in the main states (default 3); many = how many in "many-selected" (default 300)
//   setup    JS run once after the table opens, with df and tv in scope
//   props    {"<property>": value} set on every viewer first
//   skip     numeric or bool properties to leave alone in the property sweep
//   with     {"<property>": {"<other>": value}}: set while that property is swept, e.g. a mode that overrides a size
//            ({"cardHeight": {"fitHeight": false}})
//   wait     ms to let a state draw before its screenshot (default 1500)
// States: default, wide, narrow, short (a band under the grid), corner (under a scatter plot), no-current-row,
// many-selected, all-filtered-out; then each numeric property at its minimum and maximum, each bool property
// flipped, and "smallest": every size property at its minimum in a narrow dock. The report gives each state's size, png and audit findings, and lists numeric properties without a
// minimum or maximum: a user can set those to values that make the viewer unusable (cards 1 px tall), and marks a
// property change that changed nothing on screen (noEffect: another property overrides it, the data or state does not
// exercise it, or it is not wired; for your own viewer, each needs a reason).
const opts = JSON.parse(arg ?? '{}');
if (!opts.viewer)
  throw new Error('arg.viewer: the viewer\'s name');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = opts.wait ?? 1500;
const df = opts.table?.includes('\n') ? DG.DataFrame.fromCsv(opts.table) :
  await grok.dapi.files.readCsv(opts.table ?? 'System:DemoFiles/demog.csv');
await grok.data.detectSemanticTypes(df);
const tv = grok.shell.addTableView(df);
await sleep(1000);
if (opts.setup)
  await (new Function('df', 'tv', 'grok', 'ui', 'DG', `return (async () => { ${opts.setup} })();`))(df, tv, grok, ui, DG);

const select = (n) => {
  df.selection.init((i) => i < n);
  df.currentRowIdx = 0;
};
const findings = (report) => Object.fromEntries(Object.entries(report.findings)
  .filter(([, f]) => f.count).map(([k, f]) => [k, {count: f.count, first: f.first.slice(0, 3)}]));
const results = [];

/** Shoots and audits the viewer's root as it is now. */
// what is on screen, cheaply: the text, each picture's box, and a 24×24 thumbnail of each canvas
const thumb = document.createElement('canvas');
thumb.width = thumb.height = 24;
const tg = thumb.getContext('2d', {willReadFrequently: true});
const look = (viewer) => JSON.stringify([viewer.root.innerText,
  ...[...viewer.root.querySelectorAll('canvas, img, svg')].slice(0, 50).map((e) => {
    const r = e.getBoundingClientRect();
    let pixels = 0;
    if (e.tagName === 'CANVAS' && e.width && e.height) {
      try {
        tg.clearRect(0, 0, 24, 24);
        tg.drawImage(e, 0, 0, 24, 24);
        const d = tg.getImageData(0, 0, 24, 24).data;
        for (let i = 0; i < d.length; i += 4)
          pixels = (pixels * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7 + d[i + 3]) % 1000000007;
      } catch (_) {}
    }
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), pixels];
  })]);
async function capture(name, viewer) {
  await sleep(wait);
  viewer.root.dataset.harnessState = name;
  const selector = `[data-harness-state="${name}"]`;
  const r = viewer.root.getBoundingClientRect();
  const png = await shot(name, selector);
  const report = await audit(selector);
  delete viewer.root.dataset.harnessState;
  results.push({state: name, size: [Math.round(r.width), Math.round(r.height)], png: png ?? '(run with --shots)',
    findings: findings(report), looksEmpty: report.looksEmpty});
}

/** A fresh viewer docked as `dock` says, captured, then closed. */
async function state(name, dock, prepare) {
  select(opts.select ?? 3);
  df.filter.setAll(true);
  await prepare?.();
  const viewer = DG.Viewer.fromType(opts.viewer, df);
  if (opts.props)
    viewer.setOptions(opts.props);
  const ref = dock.ref ? tv.dockManager.findNode(dock.ref.root) : null;
  tv.dockManager.dock(viewer, dock.type, ref, opts.viewer, dock.ratio);
  await capture(name, viewer);
  viewer.close();
}

await state('default', {type: 'right', ratio: 0.5});
await state('wide', {type: 'right', ratio: 0.85});
await state('narrow', {type: 'right', ratio: 0.15});
await state('short', {type: 'down', ratio: 0.2});
const scatter = tv.scatterPlot();
await sleep(500);
await state('corner', {type: 'down', ratio: 0.4, ref: scatter});
scatter.close();
await state('no-current-row', {type: 'right', ratio: 0.5}, () => {
  df.selection.setAll(false);
  df.currentRowIdx = -1;
});
await state('many-selected', {type: 'right', ratio: 0.5}, () => select(Math.min(df.rowCount, opts.many ?? 300)));
await state('all-filtered-out', {type: 'right', ratio: 0.5}, () => df.filter.setAll(false));

// the property sweep, on one default-docked viewer
select(opts.select ?? 3);
df.filter.setAll(true);
const viewer = DG.Viewer.fromType(opts.viewer, df);
if (opts.props)
  viewer.setOptions(opts.props);
tv.dockManager.dock(viewer, 'right', null, opts.viewer, 0.5);
await sleep(wait);
const atRest = look(viewer);
const numeric = ['int', 'double', 'num', 'bigint'];
const unbounded = [];
let swept = 0;
for (const p of viewer.getProperties()) {
  if (opts.skip?.includes(p.name) || swept >= 30)
    continue;
  const type = p.propertyType;
  const before = viewer.props.get(p.name);
  const tries = [];
  if (numeric.includes(type)) {
    const min = p.min ?? null;
    const max = p.max ?? null;
    if (min === null || max === null)
      unbounded.push({property: p.name, min, max});
    tries.push(['min', min ?? 0], ['max', max ?? Math.max(10000, Number(before) * 100 || 10000)]);
  } else if (type === 'bool')
    tries.push([before ? 'off' : 'on', !before]);
  const others = opts.with?.[p.name] ?? {};
  const othersBefore = Object.fromEntries(Object.keys(others).map((k) => [k, viewer.props.get(k)]));
  if (Object.keys(others).length) {
    viewer.setOptions(others);
    await sleep(wait);
  }
  const base = Object.keys(others).length ? look(viewer) : atRest;
  for (const [label, value] of tries) {
    try {
      viewer.setOptions({[p.name]: value});
      await capture(`prop-${p.name}-${label}`, viewer);
      results[results.length - 1].set = value;
      if (look(viewer) === base)
        results[results.length - 1].noEffect = true;
    } catch (e) {
      results.push({state: `prop-${p.name}-${label}`, set: value, error: String(e?.message ?? e).slice(0, 200)});
    }
    swept++;
  }
  viewer.setOptions({[p.name]: before, ...othersBefore});
}
// the smallest the settings produce: every size, width or height property at its minimum, in a narrow dock
const sizeProps = viewer.getProperties().filter((p) => numeric.includes(p.propertyType) &&
  /width|height|size/i.test(p.name) && !/cache|limit|max/i.test(p.name) && !opts.skip?.includes(p.name));
if (sizeProps.length) {
  const smallest = Object.fromEntries(sizeProps.map((p) => [p.name, p.min ?? 0]));
  const withAll = Object.assign({}, ...sizeProps.map((p) => opts.with?.[p.name] ?? {}));
  viewer.setOptions({...withAll, ...smallest});
  tv.dockManager.dock(viewer, 'right', null, opts.viewer, 0.2);
  await capture('smallest', viewer);
  results[results.length - 1].set = {...withAll, ...smallest};
}
viewer.close();
tv.close();
return {viewer: opts.viewer, rows: df.rowCount,
  numericPropertiesWithoutLimits: unbounded,
  states: results};
