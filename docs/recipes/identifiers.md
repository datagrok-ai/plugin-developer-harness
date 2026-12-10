# Identifiers

An identifier is a value such as `CHEMBL1234` in a table cell. Datagrok recognises it by a regular expression and
gives it a semantic type. Its handler draws a card, the context panel shows the record it stands for
(with links to related records), and Search Everywhere finds it.

## On a database: `@datagrok-libraries/db-explorer` (preferred)

A declarative config names a connection, a schema, and the entry points: the semantic types, each with the table and
column its IDs live in and the regular expression that recognises them. db-explorer registers the detectors and the
handlers, and builds the panels and links from the database's foreign keys.

- **Example:** `public/packages/Chembl/src/explorer-config.ts` (the config), `public/packages/Chembl/src/handlers.ts`
  (`DBExplorer.initFromConfig`, custom renderers) and `public/packages/Chembl/src/package.ts` (the
  `@grok.decorators.autostart()` that runs it). Tests: `public/packages/Chembl/src/tests/db-explorer.ts`.
- **The config format:** `public/libraries/db-explorer/src/types.ts` (`DBExplorerConfig`).
  - Required: `connectionName`, `schemaName` and `entryPoints` (semType → `{table, column, regexpExample?, matchRegexp?}`).
  - Optional: `joinOptions`, `headerNames`, `uniqueColumns`, `customSelectedColumns`, `customRenderers` (`molecule`,
    `helm`, `rawImage`, `imageURL`), `explicitReferences` and `entities`.
  - `help/develop/how-to/db/register-identifiers.md` documents every field.
- **From a file:** `DBExplorer.initFromConfigPath(_package, 'db-explorer/db-explorer-config.json')` reads the same
  structure from the plugin's `files/`. Keep the config there when it may change without a rebuild.
- **Other examples:**
  - `public/packages/monomerDB/src/package.ts`: one entry point, a join with an alias.
  - `public/packages/Biologics/src/config.ts`: six entry points, renderers for molecules, HELM, images and curves.
- **No code at all:** in the platform, right-click a connection and choose **Configure Identifiers...**. Its
  **Export JSON** writes the same config, which a plugin can ship.

Steps:
1. The connection: ship it in `connections/<name>.json`, or name one that exists on the stand. Keep credentials out
   of the file ([data-access.md](data-access.md)).
2. Write the config with one entry point per ID kind, and a `regexpExample` so Search Everywhere offers it.
3. Call `DBExplorer.initFromConfig(config)` from an `autostart` function. Add custom renderers for columns that
   hold molecules or HELM.
4. Test:
   - A package test checks that a value is detected as the semantic type and that the handler returns the record.
   - A BDD feature hovers an ID, opens its panel and follows a link.

## Without a database

Register the detector and an object handler yourself:

- `public/packages/Grit/src/package.ts`: `DG.SemanticValue.registerRegExpDetector(semType, regexp, description)`
  and `DG.ObjectHandler.register(new MyHandler())`. The handler is in
  `public/packages/Grit/src/grit-issue-handler.ts` (`renderTooltip`, `renderCard`, `renderProperties`).
- For a fixed pattern only, `package.json` `meta.semanticTypes` with `parsers: [{regexp}]` is enough:
  `public/packages/Chemspace/package.json`. Then add a panel for that semantic type
  ([panels-and-menus.md](panels-and-menus.md)).
- To recognise an ID typed in the search box: a `semValueExtractor` in `detectors.js` (`public/packages/Chembl/detectors.js`).

## Traps

- **An object handler's tooltip is not shown when hovering a grid cell** (Datagrok 1.27 to 1.28, checked with a
  real mouse by two trials). It shows where the platform asks for it, such as the context panel and search
  results. For a hover over cells, give the semantic type a cell renderer that shows the tooltip, as the
  compound-IDs trial did, and record why in the plugin's notes.
- **Moving the current cell from code does not change the context panel:** the panel follows the user's clicks.
  To show an object there from code, use `grok.shell.setCurrentObject(value, false, true)`. Assigning
  `grok.shell.o = value` freezes the panel for a second, and changes made meanwhile are dropped (from
  `public/js-api/src/shell.ts`; found by the compound-IDs extension trial). Tests that check a panel click the cell
  (BDD) or call the panel function directly (package tests).
- A regular expression that matches too much makes every matching string in every table an identifier. Anchor it,
  and test it against a column of ordinary values.
- The UI a handler renders (cards, panels) is built with u2 and owned by what shows it (`host()` for a panel).
