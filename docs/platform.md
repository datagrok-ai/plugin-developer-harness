# Platform concepts a plugin developer needs

Short definitions, each with where to read more. The JS API reference is https://datagrok.ai/api/js/ (generated from
`public/js-api`).

## Plugins (packages)

- A plugin is an npm-style package with `package.json`, `src/package.ts` (its functions), `detectors.js` (semantic
  type detectors, loaded without the bundle) and optional `files/`, `scripts/`, `queries/`, `connections/` and
  `dockerfiles/`. `grok create <Name>` makes one. See `help/develop/develop.md`.
- `grok build` bundles it with rspack; there is no webpack config. `grok publish <alias>` uploads it to a stand.
  - Debug mode is the default: only you see that version.
  - `--release` makes it visible to everyone it is shared with.
- `_package` (a `DG.Package`) gives the plugin's settings (`_package.settings`), its files (`_package.files`) and its
  web root.

## Functions

- Everything a plugin adds is a function: viewers, panels, file handlers, apps, renderers, converters, menu
  commands. The platform finds them by their role (`meta.role`) and their annotations. Roles:
  `help/develop/function-roles.md`. Annotations: `help/datagrok/concepts/functions/func-params-annotation.md`.
- Register them with decorators ([examples.md](examples.md)).
- Any function on the stand can be called from any plugin: `grok.functions.call('Pkg:name', {...})`. Calls are
  logged and can be replayed, which is why analyses are written as functions.
- Scripts (Python, R, JS) and queries are functions too.

## Data

- `DG.DataFrame` holds the columns (`DG.Column`) and keeps the current row (`df.currentRowIdx`), the selection and the
  filter (both `DG.BitSet`). Source: `public/js-api/src/dataframe/`. Samples: `public/packages/ApiSamples/scripts/data-frame/`.
- Column types: string, int, double, qnum (a number with a qualifier: `<`, `>`), datetime, bool, bigint, object.
- A float column read from CSV keeps double precision. Columns made by formulas, `DG.Column.fromList('double', ...)`
  or aggregations are 32-bit floats. Compare floats with a relative tolerance.
- A missing value: `col.isNone(i)`. For a missing float, `col.get(i)` is not `null` but `DG.FLOAT_NULL`, a tiny
  number. Check `isNone` before computing with values.
- Column metadata: `col.semType`, `col.meta.units`, `col.tags` (arbitrary key-value pairs, saved with the table).

## Semantic types and units

A semantic type (`Molecule`, `Macromolecule`, `fit`, an identifier) says what values mean. Detectors set it when a
table opens. It picks the renderer, the panels, the menus and the filters.

- Molecules: SMILES or molfile in a `Molecule` column.
- Sequences: a `Macromolecule` column with `units` naming the notation (`fasta`, `separator`, `helm`) plus tags for
  the alphabet ([domains/bio.md](domains/bio.md)).

See `help/develop/how-to/functions/define-semantic-type-detectors.md`.

## Views, viewers, the shell

- `grok.shell` holds the open views (`grok.shell.tv` is the current table view), the current object (`grok.shell.o`)
  and the context panel. Source: `public/js-api/src/shell.ts`. Samples: `public/packages/ApiSamples/scripts/shell/`.
- A table view shows a table in a grid plus viewers (`tv.addViewer('Scatter plot', {...})`). Viewers save their
  properties in layouts and projects.
- Build UI with u2 ([ui-u2.md](ui-u2.md)).

## Events

- `grok.events.*` (platform), `df.onCurrentRowChanged` / `df.selection.onChanged` / `df.filter.onChanged` (a table),
  and viewer events. All are RxJS-style observables.
- Every subscription has an owner that ends it (`self.subscribe(...)` in u2). A bare `.subscribe(...)` that is never
  ended keeps running and leaks.
- Samples: `public/packages/ApiSamples/scripts/events/`.

## Server API (`grok.dapi`)

Users, groups, projects, files (`grok.dapi.files.readCsv('System:DemoFiles/demog.csv')`), connections, queries,
packages and Docker containers. Source: `public/js-api/src/dapi.ts`. Samples: `public/packages/ApiSamples/scripts/dapi/`.
From the shell, `grok s` does the same: `public/tools/GROK_S.md`.

## Files on a stand

- `System:DemoFiles/` holds demo data on most stands.
- `System:AppData/<Package>/` holds a plugin's `files/` (for example `System:AppData/Bio/samples/HELM.csv` when Bio is
  installed).
- Tests should bring their own small data: in the plugin's `files/`, or inline CSV.
