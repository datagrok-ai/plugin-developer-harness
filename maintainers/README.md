# Keeping the harness current (Datagrok team)

Outside developers see only public and help. Their agents rely on this harness for what they cannot read:
how to use the plugins whose source is private (Chem, Bio, Helm, Peptides, SequenceTranslator), the current
rules (u2, BDD, the chemical engine), and where the good examples are. When the platform changes, the harness
must change with it. A refresh is done by a Datagrok developer's agent that can read core and private, with
the **dg-refresh-harness** skill.

## What a refresh needs

- Clones of public, help, core and private, for example the Datagrok umbrella checkout with all four.
- A stand running current master, with the current Chem, Bio, Helm, Peptides, SequenceTranslator and Curves
  installed. Samples and claims are checked there.
- [sources.json](sources.json): for each harness document, the source paths it summarizes in each repository,
  and the commit of each repository it was last checked against.

## The rules a refresh keeps

- **Only the public surface leaves private and core.** The harness may state a function's name, parameters,
  result, role and behavior, as a user of the stand sees them. The same goes for package properties, rules of
  use, and known traps. Never copy private or core code, internal file paths, comments, or design notes.
- **No customer names, internal hosts or personal paths** in anything committed here.
- **Every claim has a check.** A path is checked by `node scripts/check-refs.mjs`. A function or behavior is
  checked by a sample in `public/packages/ApiSamples/scripts/domains/` that runs on the stand, or by a
  `scripts/stand-eval.mjs` probe whose result goes in the PR description.
- **Pointers over copies.** If public or help already explains something, link to it. Write it here only
  when it is missing there, or when an outside developer cannot read the source.

## The trial

[trial/](trial/README.md) runs the harness the way an outside developer would: three fresh agents with no
memory. A developer asks for a feature, the harness agent builds and tests it on a stand, and a reviewer
checks it against criteria the others never saw. Run it after large changes. The reviewer's "harness" section
lists what misled the agent. Fix that, then run the trial again.
