# Recipes

How to build each kind of extension. Each recipe gives the canonical example, the public skill to read (linked here
by `node scripts/setup.mjs skills`), the help page, the u2 notes and the traps. Every one ends the same way: a
package test for the logic, and a BDD feature for what the user sees ([../testing.md](../testing.md)).

| Recipe | Covers |
|---|---|
| [identifiers.md](identifiers.md) | IDs in cells recognised and linked to database records, with tooltips, cards and panels |
| [files.md](files.md) | file viewers, importers (parsers), exporters (savers), folder previews |
| [viewers.md](viewers.md) | viewers (JsViewer) on u2: lifecycle, properties, current row and selection, drawing, state for tests |
| [panels-and-menus.md](panels-and-menus.md) | context-panel panels, top menu, context menus, ribbon, tooltips, grid customization, docking |
| [apps-and-settings.md](apps-and-settings.md) | apps, views, routing, package settings |
| [renderers-and-types.md](renderers-and-types.md) | cell renderers, editing in cells, filters, semantic type detectors, converters |
| [data-access.md](data-access.md) | connections, queries, scripts (Python, R, JS), Docker containers, credentials |

The canonical example for each kind is in [../examples.md](../examples.md).
