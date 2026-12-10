# What is where in public and help

`public/` and `help/` are links to the developer's clones (see [CLAUDE.md](../CLAUDE.md)). Search them before
you write anything: the answer to "how does a plugin do X" is almost always a plugin in `public/packages` that
already does X.

## public

| Path | What it holds | Read it when |
|---|---|---|
| `public/js-api/` | `datagrok-api`: the `grok`, `ui` and `DG` namespaces every plugin imports | you need the signature of an API call: `public/js-api/src/` (`dataframe/`, `grid.ts`, `viewer.ts`, `widgets/`, `functions.ts`, `events.ts`, `shell.ts`, `dapi.ts`); `public/js-api/CLAUDE.md` maps them |
| `public/libraries/u2/` | u2, the UI library all new UI uses | before building any UI: [ui-u2.md](ui-u2.md) |
| `public/libraries/bdd/` | BDD: Gherkin features compiled into Playwright tests | writing UI tests: [testing.md](testing.md) |
| `public/libraries/test/` | `@datagrok-libraries/test`: package tests (`category`, `test`, `expect`, `awaitCheck`) | writing package tests |
| `public/libraries/bio/` | `@datagrok-libraries/bio`: macromolecules, notations, monomer libraries, HELM helpers, the interfaces Bio and Helm implement | anything with sequences: [domains/bio.md](domains/bio.md) |
| `public/libraries/chem-meta/` | molecule metadata and file-format helpers | reading molfiles yourself (rare; prefer Chem's functions) |
| `public/libraries/utils/` | small shared helpers | before writing a utility |
| `public/libraries/ml/`, `math/`, `statistics/` | dimensionality reduction, distances, statistics | numeric work |
| `public/libraries/db-explorer/` | identifiers: recognise IDs in cells and link them to database records | identifier support: [recipes/identifiers.md](recipes/identifiers.md) |
| `public/packages/` | about a hundred plugins, each a working example | finding how something is done: [examples.md](examples.md) |
| `public/packages/ApiSamples/scripts/` | about 400 short runnable samples by area, including `domains/chem`, `domains/bio` and the plugin samples | the fastest way to see an API used correctly |
| `public/packages/Curves/` | fitted curves: the JSON format, the cell renderer, the multi-curve viewer | anything plotting dose-response or other curves: [domains/curves.md](domains/curves.md) |
| `public/packages/Datagrid/` | a viewer built on u2, with BDD features and leak audits | the reference for a u2 viewer |
| `public/tools/` | the `grok` CLI (`datagrok-tools`); `public/tools/GROK_S.md` documents `grok s` | a CLI flag or behavior |
| `public/.claude/skills/` | public's skills: create-package, create-custom-viewer, add-info-panel and more | registration patterns; the harness links the useful ones |
| `public/.claude/rules/code-style.md` | the code style Datagrok uses | before writing code |

Plugins that are **not** in public: Chem, Bio, Helm, Peptides, SequenceTranslator and others moved to a private
repository. They are installed on stands and published to npm, and their functions are callable from any
plugin. You cannot read their source, so the domain guides in [domains/](domains/README.md) describe them.

## help

The documentation at https://datagrok.ai/help, as Markdown.

| Path | What |
|---|---|
| `help/develop/develop.md` | the main developer page: package structure, building, debug and release publishing, settings |
| `help/develop/dev-process/set-up-environment.md` | tools, `grok login` |
| `help/develop/function-roles.md` | function roles (app, panel, init, autostart, cellRenderer, fileViewer, fileExporter, ...) |
| `help/develop/advanced/decorators.md` | the TypeScript decorators that register functions, viewers, filters, renderers |
| `help/datagrok/concepts/functions/func-params-annotation.md` | the parameter annotations |
| `help/develop/packages/extensions.md` | the catalog of extension points |
| `help/develop/how-to/` | how-tos by area: `viewers/`, `files/`, `ui/`, `grid/`, `functions/`, `apps/`, `packages/`, `db/`, `tests/` |
| `help/develop/advanced/widget-introspection.md` | `getWidgetStatus`: how a viewer reports its state to tests |
| `help/develop/domains/chem/cheminformatics.md` | the chemistry API for developers: the chemical engine, search, rendering, `grok.chem` |
| `help/datagrok/solutions/domains/chem/` and `help/datagrok/solutions/domains/bio/` | what Chem and Bio do, from a user's view |
| `help/develop/how-to/tests/test-packages.md` | running package tests |

The help how-tos build UI with the older `ui.*` API. Use them for registration and wiring, and u2 for the UI
([ui-u2.md](ui-u2.md)). The JS API reference is generated from `public/js-api` and published at
https://datagrok.ai/api/js/.

## Searching

- Read and Grep work on `public/...` and `help/...` paths. If a search tool skips the links, search the clone's
  real path from `local/harness.json`.
- To find who calls an API: `grep -rn "<name>" public/packages --include=*.ts -l | head`.
- To find what a plugin exposes on the stand, which also covers the private plugins: see [reuse.md](reuse.md).
- To see what changed recently in an area (a partial clone has the full history):
  `git -C public log --oneline -20 -- libraries/u2`.
