# What a finished plugin looks like: Datagrid

`public/packages/Datagrid` was built in one go from a description of its behaviors. It is the model for what the
harness should produce: the behaviors written down precisely, then everything else (code, tests, features,
docs) organized by those behaviors. Open it and compare as you build.

## The behaviors are the README

`public/packages/Datagrid/README.md` is what users read, and it is also the spec. Each statement in it is a
behavior that a feature or a test checks. Its sections:

| Section | What it says | Your SPEC.md gives you |
|---|---|---|
| Opening paragraph | what it is for, in one or two sentences, and where the demo is | Intent |
| What it shows ("The cards") | how to add it, what is shown, in what order, with what format; every state, including the messages shown instead of content ("Select rows to show them here.") and the limits with what happens past them (up to 100,000 cards, then a message) | Behavior, Limits |
| Interactions | every gesture and what it does | Behavior |
| Settings | a table: **property, name in code, default**. Each default states its rule ("`Structure` if it is a molecule column, else the first molecule column") and each number its range | the options ([recipes/viewers.md](recipes/viewers.md), "Options") |
| Package settings | conventions of the user's data, set once for everyone; each is also a viewer property, and a viewer's own value wins | settings that belong to an organization rather than a viewer |
| Requirements | the platform version and the plugins it needs, and what happens without them ("a warning says so") | Data, Reuse plan |
| Development | how to build and test | from [testing.md](testing.md) |

Write the plugin's README in this shape from SPEC.md as you build, and keep it true. It is the developer's
documentation and the reviewer's checklist.

## Code by responsibility

| File | Holds |
|---|---|
| `public/packages/Datagrid/src/package.ts` | registrations only: the viewer, a property editor, the demo |
| `public/packages/Datagrid/src/model.ts` | property names (`PROPS`), defaults, limits: one place for the constants |
| `public/packages/Datagrid/src/settings/` | properties and package settings to one `Settings` object; the defaults' rules |
| `public/packages/Datagrid/src/viewer/` | the `JsViewer`, its live state, pure logic (sorting, picks), the u2 view |
| `public/packages/Datagrid/src/cards/` | how each kind of value is drawn: structures through Chem, curves, plain values |
| `public/packages/Datagrid/src/platform-check.ts` | refuses to start, with a message, on a platform that is too old |

Pure logic (sorting, which rows, which default) lives apart from the UI, so package tests can check it without
a view.

## Tests by area

- **Package tests:** `public/packages/Datagrid/src/tests/`, one file per area. There are tests for rendering,
  gestures and reactions to table changes, settings and the settings viewer, the pure logic, export, and the
  lifecycle, including "closing the viewer leaves no live scope".
- **BDD features:** `public/packages/Datagrid/bdd/features/`, one folder per area: `cards/`, `interactions/`,
  `reactions/`, `settings/`, `viewers/`, `demos/`. Each feature has:
  - a paragraph that restates the behavior, and names the package test that covers the logic behind it;
  - concrete values: 1001 selected rows, card ids, sizes in pixels, the exact message text.
- **Custom phrases:** `public/packages/Datagrid/bdd/bindings/datagrid.ts` declares the viewer as an element with
  named parts (`message`, `status line`, `card count`), so features read like the README. Readings come from the
  viewer's status provider.
- **The config:** `public/packages/Datagrid/bdd/bdd.config.json` is `{"tiers": ["viewers"], "audits": {"leaks": "fail"}}`.

## Notes for the next developer

`public/packages/Datagrid/CLAUDE.md` has three parts: where things are, the commands, and **platform traps**
(what the platform does that surprised the author, and how the code handles it). Write one for your plugin from
`NOTES.md` when the work is done. The next agent that works on it starts there.

## What to take from it

1. Describe every behavior precisely before code, including messages, limits and defaults with their rules.
2. Make every choice a property, with a stated default; conventions of the user's data go in package settings.
3. Give every state a short message line instead of a blank area.
4. Report state through a status provider, so features read it instead of the DOM.
5. Organize tests and features by the README's areas, with concrete values.
6. Keep pure logic apart from the UI, and test it directly.
7. Leave a README, a CLAUDE.md with platform traps, and a CHANGELOG.
