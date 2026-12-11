# Building, publishing and testing on the stand

Everything here runs against the stand the developer chose (`stand` in `local/harness.json`; it is `<alias>`
below). Each command has been run end to end on a plugin made with `grok create`, outside the Datagrok monorepo,
with every dependency from npm.

## Build and publish

```bash
npm run typecheck          # the build does not type-check; this does
npm run build              # bundles with rspack and regenerates src/package.g.ts from the decorators
grok publish <alias>       # debug mode (only you see this version); it rebuilds by itself
```

- Before the first build of a new plugin:
  - `npm uninstall cash-dom dayjs rxjs`. The platform serves these modules, and `grok check` warns about the
    scaffold's own copies; its suggested fix, `catalog:`, works only inside the Datagrok monorepo.
  - A plugin outside a git repository prints a harmless `git rev-parse HEAD` error on every publish. Ignore it: create
    a repository only if the developer asks for one.
- To check what is on the stand: `grok s packages list --host <alias> --filter <Name>`. The server name of a plugin
  made by `grok create MyPlugin` is `Myplugin`.

## Package tests (logic, and UI driven from code)

They use `@datagrok-libraries/test` and run in a browser page logged in to the stand.

- **Files:**
  - `src/package-test.ts`: the entry point that `grok create --test` writes. Import each test file there for its
    side effects (`import './tests/my-tests';`).
  - `src/tests/*.ts`: the tests.
  - Examples: `public/packages/SQLite/src/tests/sqlite-tests.ts`, and the u2 viewer tests in
    `public/packages/Datagrid/src/tests/`.
- **API:** `category`, `test`, `before`, `after`, `expect`, `expectFloat`, `expectArray`, `expectTable`,
  `awaitCheck` and `testViewer`, from `@datagrok-libraries/test/src/test` (not `utils/src/test`). For u2 UI, use
  `byName`, `byItem`, `user.click` and `u2test` from `@datagrok-libraries/u2/testing`.
- **Plugins the tests need:** list them (Chem, Bio, ...) in `package.json` under `grok.testDependencies`.

Run them:

```bash
node scripts/plugin-test.mjs <alias> <plugin folder>                             # builds, publishes (debug), tests
node scripts/plugin-test.mjs <alias> <plugin folder> --skip-build --skip-publish  # after a publish: seconds
node scripts/plugin-test.mjs <alias> <plugin folder> --skip-build --skip-publish --category "My viewer"
```

The wrapper runs `grok test --host <alias> --skip-node` with Playwright's Chromium as Puppeteer's browser.
Without `--skip-build --skip-publish`, it builds and publishes (debug) first.
If that browser fails to start ("Session closed", "Target closed"), which happens in containers and sandboxes where
Chrome's own sandbox cannot run, add `--chrome-no-sandbox`. If `grok test` still cannot run, run the published
plugin's tests inside a stand page:

```bash
node scripts/stand-eval.mjs <alias> scripts/probes/package-tests.js --arg '{"package": "Myplugin"}' --timeout 900
```

Report that you used this route and why.
- `--skip-node` is needed because the Node test pass cannot load u2 plugins. Deleting the `testNode` export from
  `package-test.ts` works too.
- `grok test` runs plugins that use u2 in **strict mode**: a u2 misuse throws `U2UsageError` and fails the run.
  Its message names minified classes; the stack's `webpack://` frame names the file.

Test what you reuse, too. A package test for each reused function with your data's edge cases (an empty value,
the last record of a file, a huge value) catches the reused function's bugs before users do.

Traps:
- **No `instanceof` on your own classes across the two bundles.** The plugin's code is in `package.js` and the
  tests in `package-test.js`, each with its own copy of every class. Find your viewer by what it reports:
  `DG.toJs(viewer.dart)?.getWidgetStatus?.()`.
- **`expect(x, undefined)` checks `x === true`** (the expected value defaults to `true`). Write
  `expect(x === undefined, true)`.
- **Wait, never sleep:** `await awaitCheck(() => condition, 'what was expected', 5000)`.
- Clean up in `after`: close the views and tables a test opened, and delete what it created on the server.
- The test library closes every view after each test, so a viewer made in `before` is gone by the second test.
  Make what a test needs in that test. (`closeAll: false` is in public's source, not in the npm 1.4 release.)
- Before a viewer's plugin has loaded, the platform shows a stand-in viewer that answers every property, so a
  wait such as `typeof viewer.someGetter === 'boolean'` passes on it. Check a field only your viewer has
  (Datagrid's tests find their viewer this way: `public/packages/Datagrid/src/tests/`).

## BDD features (what the user sees and does)

`@datagrok-libraries/bdd` compiles Gherkin features into Playwright tests that drive the real UI on the stand.
Every behavior in `SPEC.md` gets a scenario.

**Set up once per plugin:**

```bash
npm i -D @datagrok-libraries/bdd @playwright/test
npx grok-bdd init                        # bdd/ with config, bindings, a smoke feature; never run `grok-bdd link`
npx playwright install chromium          # if the browser is missing
```

Set `bdd/bdd.config.json` to `{"tiers": ["viewers"], "audits": {"leaks": "fail"}}`. The `viewers` tier adds the
steps for viewers: properties, readings, hit areas. Without it they do not exist.

**Write features in `bdd/features/*.feature`.** The vocabulary is fixed: list it with
`node scripts/plugin-bdd.mjs <alias> <dir> list-steps`, and write only steps it has. Rules:
- Every feature starts (in `Background:`) with `Given user is logged in`. That step boots the page.
- Open data with steps such as `user opens iris dataset`. Datasets differ per stand, so check the values on yours.
- A viewer added through the UI: `the toolbox pane is shown`, then `user clicks on "<Viewer name>" icon in toolbox`.
  The viewer needs `meta: {toolbox: 'true'}` (or `toolbox: true` in its decorator).
- Check what is drawn, not only the viewer's numbers. A status reading says what the code thinks it shows, and a
  bug can draw a message where a curve should be. Read the text and parts in the cards (element and part
  phrases), and add scenarios for a narrow viewer and a resize.
- Read what your viewer shows through its status provider (`addStatusProvider`):
  `the "items" reading of <Viewer name> viewer should be 150`.
- `user makes row N of table "x" current` counts rows from 1.
- `<list> should have N items` counts the rows a virtual list has rendered. For all of them, use
  `should have N items in total`.
- Custom steps or element names go in `bdd/bindings/*.ts` (example: `public/packages/Curves/bdd/bindings/curves.ts`).
- A viewer's root is named `viewer-<its name, spaces as dashes>` (`viewer-Scatter-plot`, `viewer-HELM-Profile`). A
  selector copied from another plugin's bindings finds nothing for a name with a space, and the step reads nothing.
- Keep out of features: server-side Python, R or containers, outside services, and anything with no UI. Those are
  package tests. A feature removes what it adds on the server.
- Read `node_modules/@datagrok-libraries/bdd/README.md`. Its "not on npm yet" and `grok-bdd link` advice is
  out of date.

**Compile and run:**

```bash
node scripts/plugin-bdd.mjs <alias> <plugin folder> compile          # writes bdd/generated/: commit it
node scripts/plugin-bdd.mjs <alias> <plugin folder> run --reporter=list
node scripts/plugin-bdd.mjs <alias> <plugin folder> run -g "current row"
```

The wrapper sets `DATAGROK_URL` and `DATAGROK_AUTH_TOKEN` (from `grok s token`). Without them, grok-bdd assumes
`http://localhost:8888` and an alias named `localhost`, and may create a `bddsecond` user on the stand.

The `layout`, `errors`, `balloons`, `operability` and `leaks` audits run on every scenario.

**Examples:**
- `public/packages/Dendrogram/bdd/`: a custom viewer read through its status.
- `public/packages/Datagrid/bdd/`: a u2 viewer with the leak audit.
- `public/packages/Jmp/bdd/`: a u2 file viewer.
- `public/packages/Curves/bdd/`: a viewer, a renderer and an import.

## Look at it

```bash
node scripts/stand-eval.mjs <alias> probe.js --shot shot.png
```

`probe.js` opens the data and shows the feature, then you Read `shot.png`. Check each spec behavior visually, and
check the layout:
- nothing cut off or overlapping;
- captions aligned;
- sensible sizes;
- the empty and error states.

## Leaks

```bash
node scripts/stand-eval.mjs <alias> scripts/probes/leak-check.js \
  --arg '{"viewer": "My viewer", "table": "System:DemoFiles/demog.csv", "cycles": 20}'
```

It adds and closes the viewer 20 times, after one warm-up, beside a baseline viewer. Pass when:
- u2 scopes, timers and listeners stay at 0 change;
- `u2Leftovers.total` is 0;
- DOM nodes grow no more than the baseline's.

A platform-side fact to subtract (Datagrok 1.27 to 1.28): every closed JsViewer stays in `DG.Widget.getAll()` (+1 per
close) with about 30 DOM nodes, one `copy` listener and two ResizeObservers, all added by the platform. The
probe's `pageLeftovers` lists listeners and observers by where they were added. That is not your plugin's leak. To tell the two apart, compare with
another JsViewer, for example `"baseline": "Datagrid"` when that plugin is installed. For a panel or app, write the
same loop: open it, close it, count.

## Speed

Time what the user waits for, in a probe:

```js
const t0 = performance.now();
df.currentRowIdx = 5;
await new Promise((r) => { const s = viewer.onRendered?.subscribe(() => { s.unsubscribe(); r(); }); });
return {ms: performance.now() - t0};
```

Measure the first time (cold) and again (cached), with the spec's data sizes. A headless browser paints only about
every 50 ms, so it cannot time anything shorter than a frame through painting. Time the synchronous work itself
(`performance.now()` around the build), and use `--headed` in `stand-eval` for frame timing. Measure scrolling through many items
too. Record the numbers in `NOTES.md`, and compare them with the limits in `SPEC.md`.

## After the work

Debug versions stay on the stand for the developer who published them. When the work is accepted, the developer
releases it: bump `version`, add a `CHANGELOG.md` entry, then `grok publish <alias> --release`. Never do this
yourself.
