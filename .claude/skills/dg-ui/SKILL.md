---
name: dg-ui
description: Build Datagrok plugin UI with u2 (@datagrok-libraries/u2), the only UI library new plugin code uses. Covers viewers, panels, views, dialogs, forms, lists and cards. Use before writing any UI in a plugin, and when a public skill or help page shows the older ui.* API.
---

# UI with u2

1. Read [docs/ui-u2.md](../../../docs/ui-u2.md), then `public/libraries/u2/AGENTS.md` in full. The rules there are
   checked: `grok test` runs u2 plugins in strict mode, and a misuse fails the test.
2. Find the closest sample in `public/libraries/u2/docs/samples/`, and for a viewer, in `public/packages/Datagrid`.
   Copy its shape. Do not design your own lifecycle.
3. Decide the owner before writing code:
   - a viewer: `Scope.root` from `onTableAttached` to `detach`;
   - a panel: `host()`;
   - a view: `ViewHost`.

   Build everything inside that owner: components, `self.subscribe(...)` for platform events, `on(el, ...)`
   for DOM events, `effect` for reactive state, `owner.task` for async work. No bare `.subscribe(`,
   `addEventListener`, `setInterval` or `setTimeout` without an owner's cleanup.
4. Lists and cards are virtualized (`VirtualList`, `VirtualGrid`). Render only what is shown, and keep expensive
   results in a bounded cache keyed by the value, not by the cell.
5. A viewer's choices are its properties ([docs/recipes/viewers.md](../../../docs/recipes/viewers.md), "Options"):
   - every column it reads, defaulting to the best match;
   - every non-obvious setting (sizes, toggles, modes, limits) with a sensible default;
   - applied live and saved with the layout.

   Add them even when the request does not mention them.
6. Give tests a handle:
   - `addStatusProvider` with the numbers a user would read (items shown, current item, message);
   - `isRenderPending` and `onRendered` if drawing is asynchronous;
   - `name` on components, so BDD finds them by their names.
7. After building, check how it looks: [docs/visual-check.md](../../../docs/visual-check.md).
   - Take screenshots on the stand of every state (main, empty, invalid, many items) at narrow and wide sizes, and
     read each one.
   - Run `scripts/probes/layout-audit.js` on your root.
   - Check the icons: the platform's icons, one size, aligned with their text.
   - Compare with a built-in viewer beside it.

   Then run the leak check in [docs/testing.md](../../../docs/testing.md).

When u2 lacks what you need, say so to the developer at intake, naming the component and the job, and recommend
the closest u2 component (for a sideways strip: `VirtualGrid` or `VirtualList`). Build something of your own only
if the developer chooses it after hearing the cost: new code to maintain, and never a hand-written virtualizer
without that choice. Never import u2's internal paths, style `.u2-*` classes, or subclass a control to reach its
internals.
