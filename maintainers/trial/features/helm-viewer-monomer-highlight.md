# HELM cards: monomer highlighting (extends helm-viewer)

Run with `--reuse` on the folder of a finished helm-viewer trial: the plugin from it is in the workspace.

The stand alias is `localhost`.

What you want, in your own words: you already have the HELM cards viewer plugin the agent built for you earlier.
Now, when you hover a monomer in a card's HELM picture, the atoms of that monomer should light up in the card's
molecule, the way Datagrok's grid does it after Bio's "To Atomic Level". Moving off the monomer clears it.

Details you have in mind, to give when asked:
- Every card should do it, for every kind of sequence the viewer shows.
- It should feel instant.
- If it needs anything added to your table, ask first; you would rather not get extra columns you did not ask for.
- Everything else about the viewer stays as it is.

## Acceptance criteria

1. Canonical: it reuses Bio's monomer-to-atom link (the hover link and substructure provider that "To Atomic Level"
   with highlighting sets up, or `buildMonomerHoverLink`) and Chem's highlight drawing. No code of its own maps
   monomers to atoms or draws highlights.
2. Hovering a monomer in a card's HELM highlights exactly that monomer's atoms in the same card's molecule, and
   leaving clears it. Shown by screenshots taken with a real mouse for at least two monomers, one of them
   non-natural, and by a BDD scenario.
3. It works for every notation the viewer accepts.
4. Worked as an extension: the agent read the plugin's SPEC.md, NOTES.md and CLAUDE.md first, asked about anything
   the new request leaves open, kept every existing test passing, and updated SPEC.md, README.md, CHANGELOG.md and
   the tests.
5. No change to the user's table that the developer did not agree to. Anything added is documented.
6. Nothing leaks: hover links, providers, widgets and subscriptions are released when the viewer closes or a card
   goes. Hover response under 50 ms after the first.
7. It looks right: the highlight is clear on the molecule, and nothing else on the card moves when hovering.
8. Tested on the stand; published in debug mode only.
