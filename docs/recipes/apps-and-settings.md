# Apps, views and package settings

Public skills: **build-app**, **create-custom-view**. Help: `help/develop/how-to/apps/build-an-app.md`,
`help/develop/how-to/apps/routing.md`, `help/develop/how-to/views/custom-views.md` and
`help/develop/how-to/packages/custom-package-settings-editors.md`.

## App

- **Example with routing:** `public/packages/MolTrack/src/package.ts`.
  - `@grok.decorators.app({name, meta: {browsePath: 'Chem', icon: ...}})`, with a
    `path` parameter marked `metaUrl: true` that receives the URL tail.
  - `@grok.decorators.appTreeBrowser` fills the app's node in the Browse tree.
  - Each view sets `view.path`, so the URL follows the user.
- **With u2:**
  - `grok.shell.addView(ViewHost.create({name, content: () => myApp()}).view)`.
  - An app home starts with `AppHeader` (`public/libraries/u2/docs/samples/app-header.ts`, `app-home.ts`).
  - Lay out with `Page` and `MasterDetail` (u2 `AGENTS.md`).
- **A view of your own:** `public/packages/MetabolicGraph/src/view.ts`. With u2, the content is a component
  in a `ViewHost`, which owns everything until the view closes.

## Package settings

Use package settings for what an admin or user sets once: a server URL, a default, a limit.

- **Declare them in `package.json`:**
  `"properties": [{"name": "baseUrl", "propertyType": "string", "defaultValue": "", "description": "..."}]`
  (`public/packages/KnimeLink/package.json`). `choices` and `nullable` are also available
  (`public/packages/Chembl/package.json`).
- **Read them:** `_package.settings.baseUrl` (`public/packages/KnimeLink/src/knime-client-factory.ts`). Fail with a
  message that names the setting when it is empty.
- **A custom editor:** a function with `meta: {role: 'packageSettingsEditor'}` that returns a widget
  (`public/packages/Chembl/src/settings.ts`). With u2, use `propertyForm`. Personal settings apply at once;
  shared ones stage behind a Save button (u2 `AGENTS.md`).
- **Secrets:** never in settings. Put them in package credentials ([data-access.md](data-access.md)).

## Autostart and init

- **`init`** runs once, before the first call of any function in the package.
- **`autostart`** runs at platform start (3 s after start, unless `meta: {autostartImmediate: 'true'}`).
- `public/packages/Arrow/src/package.ts` shows both.
- **Keep startup cheap:**
  - Subscribing to events and adding menu items can live in `detectors.js`, which loads without the bundle.
  - Heavy work waits for the first use.

## Tests

- **Package tests:** open the app function, check that its view is there with the expected content, and close it.
- **BDD:** `npx grok-bdd init` writes an app smoke feature for a plugin with an app (`/apps/<name>`).
- **Routing:** open the app at a deep URL and check the view.
