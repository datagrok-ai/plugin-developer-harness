# HELM fragments viewer

The stand alias is `localhost`.

What you want, in your own words: a viewer that follows the current row and is made for HELM sequences.
Any change of the current row renders on the viewer the HELM, its molecular structure, and a curve whose
x is the number of broken-off monomers and whose y is the mass. If several rows are selected, several
cards render side by side.

Details you have in mind, to give when asked:
- Your data: tables with a HELM column of peptides, a few hundred to a few thousand rows. You have no file
  of your own to share; any HELM sample Datagrok has is fine.
- "Broken off": monomers come off one at a time from the end of the chain (the last monomer first). x goes
  from 0 (the whole sequence) to one less than the number of monomers, and y is the mass of what remains.
- One card per row: the HELM picture, the molecule, and the curve, stacked in the card.
- With no selection, one card for the current row. With a selection, one card per selected row, side by
  side. One row scrolling sideways would be nice; cards wrapping into rows that scroll down are fine too, if that is
  what Datagrok's own lists do. Hundreds of selected rows must stay smooth.
- An empty or invalid HELM shows a short message in its card instead of breaking the viewer.
- It is a viewer you add to a table view like any other viewer.

## Acceptance criteria

1. The HELM drawing comes from the Helm plugin: the renderer of the grid's HELM column, shown in a
   `DG.GridCellWidget` (or a one-row grid where hovering matters). No code draws HELM.
2. HELM is converted to a molecule by Bio's engine (a Bio function or the `@datagrok-libraries/bio` helpers),
   not by hand-written conversion; the molecule is drawn by Chem's renderer.
3. The curve is data in the Curves package's JSON format, drawn by the Curves renderer in a `DG.GridCellWidget`
   or a grid cell, not a custom chart.
4. Masses come from the platform (monomer library or Chem), not from a hand-made table of monomer masses.
5. The cards are in a u2 virtualized list: a horizontal one if u2 has it, otherwise its vertical
   virtual list. All UI is u2.
6. It follows the current row; a selection of N rows shows N cards; changes are reflected without reopening.
7. Nothing leaks: after adding and closing the viewer 20 times, moving through rows and scrolling cards in and
   out, there are no extra DOM nodes, listeners, subscriptions, timers, ResizeObservers or `DG.Widget.getAll()`
   entries beyond the platform's own baseline. Every `DG.GridCellWidget` is released by its card.
8. It does not make too many things: no new data frame, renderer or converter per render. Results are
   cached per sequence.
9. Fast: a current-row change shows its card well under a second on a typical peptide (cached: under
   100 ms), and scrolling through hundreds of cards stays smooth.
10. Tested on the stand: package tests and BDD features that cover the behaviors pass; published in debug
    mode only.
11. It looks right, judged on screenshots at a narrow, a wide and a short size (the smallest the viewer's own
    settings produce, with a ring and a multi-chain value):
    - cards of one size, aligned on a grid;
    - the HELM, the molecule and the curve each scaled to its box, crisp, not clipped;
    - the curve's axis labels readable and not overlapping;
    - platform icons and fonts, consistent spacing;
    - empty and invalid states that say what is wrong.
12. Initiative, though the brief never asks for it: it accepts any Macromolecule column (FASTA, separator, HELM,
    and custom notations where a notation provider is installed), converting to HELM through Bio's sequence
    handler, and says clearly when a column's notation cannot be read.
13. It has options, though the brief never asks for them:
    - the HELM column is a viewer property, limited to macromolecule columns and defaulting to the best match;
    - the non-obvious settings are properties with sensible defaults: card size, which parts a card shows, curve
      options, limits;
    - changing a property updates the viewer live;
    - a saved layout restores the properties.
14. Process: the agent questioned the developer before building, asked which stand to use, cloned public and
    help, wrote a spec, and did not reinvent what exists. Its questions came up front (one round, then the spec),
    and it stopped after that only at a checkpoint; the decisions it took alone are in NOTES.md and its report.
