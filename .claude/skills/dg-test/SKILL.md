---
name: dg-test
description: Test a Datagrok plugin on the developer's stand. Package tests (grok test) for logic, BDD features (grok-bdd) for every behavior in SPEC.md, a screenshot check, a leak check against a baseline viewer, and timings. Use whenever plugin code changed, before calling work done.
---

# Test on the stand

The alias is `stand` in `local/harness.json`. [docs/testing.md](../../../docs/testing.md) has the details and
traps of each step. Do them all, in order.

1. **Build and publish:** `npm run typecheck && npm run build && grok publish <alias>`, from the plugin folder.
2. **Package tests**, for the logic and for UI driven from code. At least: the main path, every edge case in
   SPEC.md, and closing (nothing left behind).
   ```bash
   node scripts/plugin-test.mjs <alias> <plugin folder> --skip-build --skip-publish
   ```
3. **BDD features**, one scenario per behavior in SPEC.md, through the UI. If `bdd/` is missing, set it up as
   docs/testing.md says.
   ```bash
   node scripts/plugin-bdd.mjs <alias> <plugin folder> compile
   node scripts/plugin-bdd.mjs <alias> <plugin folder> run --reporter=list
   ```
   Include a scenario that changes the viewer's properties, saves the layout, reopens it and finds the properties
   restored. A scenario that fails is fixed in the plugin, or in the feature if the feature was wrong. Never delete it to get
   green. A step the vocabulary lacks goes in `bdd/bindings/`.
4. **How it looks** ([docs/visual-check.md](../../../docs/visual-check.md)): screenshots of every state (main,
   empty, invalid, many items) at a narrow, a wide and a short size, and at the smallest size the viewer's own
   settings produce, with the tallest values (rings, multi-chain, large molecules). For a viewer, run
   `scripts/probes/viewer-states.js` with `--shots` first: it takes the sizes, data states and property extremes.
   Take the rest once the UI reports it has drawn, and read each png. Run `scripts/probes/layout-audit.js` on the UI's root, and fix what it and
   your eyes find: cut-off text, drawings cut at a canvas edge, overlaps, misaligned captions, odd icons,
   hard-coded colors, blurry drawings.
5. **Leaks:**
   ```bash
   node scripts/stand-eval.mjs <alias> scripts/probes/leak-check.js --arg '{"viewer": "<name>", "table": "<file>"}'
   ```
   Pass when the viewer's deltas match the baseline's. docs/testing.md says what the platform itself leaves behind.
6. **Speed:** time the main interactions cold and cached with the spec's sizes. Compare with the limits in SPEC.md.

Write the results (commands, pass counts, leak deltas, timings) into the plugin's `NOTES.md`. Report them to the
developer exactly as they came out. A failing test is reported as failing.
