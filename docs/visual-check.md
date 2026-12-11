# How it looks

A feature that works but looks out of place is not done. Users judge a plugin by whether it looks like the rest of
Datagrok: the same fonts, icons, spacing and colors, nothing cut off, nothing jumping. Check every surface you
built on screenshots, and measure what the eye might miss.

## Screenshots of every state

**For a viewer, start with the states probe.** It docks the viewer wide, narrow, short and in a corner under a
scatter plot, with no current row, many rows selected and every row filtered out, then sets each numeric property
to its minimum and maximum and flips each toggle. Each state gets a screenshot and a layout audit:

```bash
node scripts/stand-eval.mjs <alias> scripts/probes/viewer-states.js --shots <plugin>/screenshots/states \
  --arg '{"viewer": "<name>", "table": "<a file on the stand with real data>"}' --timeout 600
```

Read every png it saves, and fix what looks wrong, as well as what the audit lists. Run it again with `--scale 1`:
screenshots are 2x by default, while ordinary screens and the BDD runner are 1x, and renderers can differ there (a
trial's HELM drew at 2x and stayed blank at 1x). It also lists numeric properties
without limits. Then add the states the probe cannot know: your edge values (the longest, a ring, an invalid one),
hover and tooltips, and changes while the viewer is shown.

For each piece of UI, take screenshots on the stand with `scripts/stand-eval.mjs ... --shot <png>`. The script
renders at 2x: a crisp image to read, and blur shows up. Read every png. Cover:

- **The main state**, with the worst real data: the longest names, IDs and sequences the data has, and big and small
  numbers. Short values hide every overflow.
- **The edge states the spec lists:** empty, no current row, an invalid value, one item, many items. Include the
  case where the items do not fit and must scroll.
- **Sizes:** the viewer docked narrow (about 300 px) and wide, and **short**: docked beside or under a built-in viewer
  at half the view's height. Also the smallest size the viewer's own settings produce (a "fit height" or "cards per
  row" property, a band that shrinks when another viewer is docked): that is where drawings get clipped. Show the
  tallest and widest values in these states (rings, multi-chain sequences, large molecules), not only short ones.
  Content must fit the height it gets (scale, scroll inside, or hide parts by a property). Each item must fit the
  width it gets: shrink it, or hide parts, below the width it was designed for. A card wider than the viewer, seen
  through a sideways scroll, shows cut drawings; one item must never need scrolling to be seen whole.
  A fixed height that clips the bottom (an axis, a button) is a defect. Make a viewer narrow with
  `grok.shell.tv.dockManager.dock(viewer, 'right', null, '', 0.2)`, or by setting `viewer.root.style.width`
  in a probe.
- **Cards:** sized to their content, not stretched to the viewer: a typical docked viewer shows several. Each part
  gets the space its content needs (a molecule's box follows the molecule's shape, a straight HELM chain a single
  line), and a card is not mostly empty. Below the size a part needs, the part is hidden and the card says so in a
  short line ("Structure hidden: widen the viewer"); see [recipes/viewers.md](recipes/viewers.md), "Below the size
  an item was designed for". Curves draws its axes only from a minimum size ([domains/curves.md](domains/curves.md)).
- **Panels and tooltips:** the context panel is narrow by default and the user widens it. Draw at the size you
  get, redraw on resize (do not scale a picture with CSS), and make a status line ("Unknown compound") read as a
  status, not as a value row. A tooltip fits its content without scrolling.
- **Changes while it is shown:** grow and shrink the selection, change the current row, edit a value, change each
  property, with items already on screen. Items that stay visible must update (labels, counts, highlights), not
  only the ones that scroll in.
- **Beside the platform's own UI:** the same view with a built-in viewer, or the grid, next to yours. Yours should
  not stand out.

Save the screenshots in the plugin's `screenshots/` folder, not a temporary folder, and list them in `NOTES.md`
with the state each shows. The developer and reviewers look there.

Take a screenshot when the UI says it is drawn, not after a fixed sleep. Wait for its status provider's numbers,
`isRenderPending === false`, or `onRendered`. The first time a plugin loads on a page takes seconds, and a shot
taken too early shows a blank area that looks like a bug.

Compare each drawing with the grid's own drawing of the same value: it must be at least as readable (monomer
labels, atom labels, tick labels). After a resize or a property change, take the shots again: cards rebuilt by a
resize are where caching and cancellation bugs show.

## What to look at

| Look at | Right | Wrong |
|---|---|---|
| Fit | content fits its box; long text truncates with a tooltip; lists scroll | text cut mid-letter, captions overflowing, a scrollbar for 2 px, content under the dock's edge |
| Alignment | captions and editors line up in columns; cards on a grid; baselines match | a caption 3 px lower than its value, cards of uneven sizes, ragged left edges |
| Icons | the platform's icons (u2 `iconButton` and `Icon` names, `ui.iconFA` names in older code), one size per row, centered with their text | emoji, a missing glyph (empty box), icons of mixed sizes, a blurry bitmap |
| Spacing | u2's spacing (forms, `Page`, cards); consistent gaps | elements touching, uneven gaps, padding hand-tuned per element |
| Type | the platform font and sizes; u2's text styles | a different font family, oversized headings, bold everywhere |
| Color | the platform's design tokens (`var(--grey-5)`, `var(--blue-1)`, ...), color coding from the column | hard-coded `#hex` colors, a palette of its own, low contrast |
| Drawings | molecules, sequences and curves drawn by their plugins at the right size for the canvas, crisp at 2x (canvas sized by `devicePixelRatio`) | blurry or stretched drawings, a structure clipped at the edge, axis labels overlapping |
| States | empty, loading and error states say what is going on in a short line, once | a blank area, a spinner that never ends, a stack trace, the same message twice |
| Scrolling | content that continues out of view shows a scrollbar or a cut-off item at the edge | a strip that looks complete while 1,000 items hide beyond it |
| Motion | nothing jumps when data arrives; the scroll position is kept | the layout shifting as images load, the list jumping to the top on each change |

## Measure

Run the layout audit on your UI's root after the probe that opens it:

```bash
cat my-probe.js scripts/probes/layout-audit.js > /tmp/probe-and-audit.js   # the audit reads `arg` as its selector
node scripts/stand-eval.mjs <alias> /tmp/probe-and-audit.js --arg '{"selector": ".my-viewer"}' --shot ui.png
```

It reports:
- text cut off without a tooltip, and text running past the panel or scroller it is in (`clippedByContainer`,
  which also flags a root wider than its panel). Truncation that ends in an ellipsis is listed apart (`ellipsized`):
  intended, as long as hovering shows the whole text;
- elements outside the root;
- overlapping siblings;
- click targets under 16 px;
- broken images;
- icons that drew nothing;
- inline hard-coded colors;
- the fonts used, against the platform's;
- text whose lines run out of the bottom of a box that hides its overflow (cut through horizontally);
- drawings too small or too thin to read (`squeezedDrawing`: a chart 91 px wide and 548 tall);
- drawings larger than the box they scroll in (`drawingLargerThanScroller`), which can never be seen whole;
- for each canvas, the margin around what it drew (`canvases[].inkMargins`), and a drawing whose ink reaches an edge
  (`drawingAtEdge`): often a molecule, ring or axis cut off by a box smaller than the renderer assumed, which no
  other check can see. A canvas that scrolls (a grid, a plot's data area) reaches its edges by design; judge the
  drawings sized to a box: cards, cells, widgets. Uneven margins (43 px above, 7 below) show a drawing pushed to
  one side.

Fix each finding or say why it is right. The audit also measures the platform's and u2's own chrome inside your
root (a dialog's small close icon, for example): judge only the elements your plugin made. An empty report is not
a pass on its own: read the screenshot.

**Nothing moves on hover.** When hovering or selecting changes what is drawn (a highlight), measure that nothing
else moved, in the same page: the boxes of the parts (`getBoundingClientRect`) and the extent of each drawing (the
first and last columns of drawn pixels on its canvas), at rest and in each hover state. Screenshots from separate
runs or builds do not compare.

To check a specific alignment, measure it:
`el.getBoundingClientRect()` for the two boxes that should line up, and `getComputedStyle(el)` for the rule that
won. Do not judge alignment by eye at 1x.

BDD's `layout` audit runs on every scenario and catches some of the same problems in CI.

## Reviewers

A reviewer takes and reads their own screenshots of the states above, at the sizes above. They report what looks
wrong, with the png path and the element. Looking at the author's screenshots is not enough: they show what the
author chose to show.
