# Compound IDs: similar compounds (extends compound-ids)

Run with `--reuse` on the folder of a finished compound-ids trial: the plugin from it is in the workspace.

The stand alias is `localhost`.

What you want, in your own words: in the compound pane your plugin shows for an ACME ID, add the five registry
compounds most similar to it by structure, each with its ID, name, structure and similarity. Clicking one shows
its own pane.

Details you have in mind, to give when asked:
- Similarity the usual way chemists do it; you trust Datagrok's defaults.
- The registry stays the one in the plugin (about 200 compounds); it may grow to a few thousand.
- An unknown ID shows no similar compounds.

## Acceptance criteria

1. Canonical: similarity comes from Chem's functions (fingerprints and similarity search as Chem provides them),
   not from fingerprint or similarity code of its own. Structures are drawn by Chem's renderer.
2. The five are correct: checked against Chem's own similarity search for at least two IDs.
3. Fast: the section shows within half a second after the first use; fingerprints or results are computed once and
   cached, not per click.
4. Worked as an extension: the agent read the plugin's SPEC.md, NOTES.md and CLAUDE.md first, kept the existing
   tests passing, and updated SPEC.md, README.md, CHANGELOG.md and the tests.
5. Nothing leaks after clicking through 50 IDs; it looks right in a narrow and a wide context panel.
6. Tested on the stand; published in debug mode only.
