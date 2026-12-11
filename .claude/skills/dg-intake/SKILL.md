---
name: dg-intake
description: Before building any new Datagrok feature or plugin, question the developer until their intent, data and expected behavior are unambiguous, then write SPEC.md (intent, data, behavior as Gherkin scenarios, non-functional limits, reuse plan) and have them confirm it. Use whenever the developer asks for something new, or an existing SPEC.md does not cover the request.
---

# Intake: understand before building

A feature built on a guess gets built twice. Your job here is to find every place where two reasonable
developers would build different things, and settle each one with the developer. The behaviors you agree
on become the BDD scenarios that test the work, so they must be concrete enough to check.

## How to ask

The developer wants to leave you working, so this is the time to ask, not later.
- **One round, two at most.** Cover setup (clones, stand) and everything about the feature you can foresee for the
  whole job, including what you would otherwise ask mid-build: limits, defaults, empty and error states, layout
  trade-offs, what may change in their data. Group the questions under headings. Use the question tool when you
  have one; otherwise write a numbered list, end your turn and wait.
- **End with:** "May I finish unattended, deciding anything else on my recommendations? I'll stop only to confirm
  the spec, for a change of scope or data, and at the end." If they say yes, keep to it.
- Every question offers options and a recommended answer with a one-line reason, so the developer can
  answer "1a, 2 recommended, 3: …".
- Do not ask what the request already answers, and do not ask what you can find out yourself: the data in a
  file they named, whether a function exists, what a plugin provides. Find it out instead.
- Stop when the open questions would not change what you build. A question whose recommended answer you would
  take anyway is a decision: make it, and write it under Decisions in `NOTES.md`.

## Before the first round

1. Read the request twice. List the nouns (data, columns, objects) and the verbs (what happens when).
2. Do a quick reuse scan ([docs/reuse.md](../../../docs/reuse.md)), so your questions can say "Datagrok
   already does X with Y. Use it?" instead of "how should X work?". For chemistry and biology, read the
   matching [docs/domains/](../../../docs/domains/README.md) page.
3. If the work is in an existing plugin, read its README, CLAUDE.md, package.json and `src/package.ts`.
4. For anything with UI, read [docs/ui-u2.md](../../../docs/ui-u2.md) ("Shapes": what u2 has), and for a viewer
   [docs/recipes/viewers.md](../../../docs/recipes/viewers.md) ("Options"). A question whose recommendation the
   harness rules out (a hand-made sideways strip, a column default of "the first one", a cap on items to stay fast)
   leads the developer to agree to it, and the work is rebuilt after review.

## What to settle

Pick what the request leaves open. Each line is a question you might ask.

**Outcome.** (A command is always recorded and rerunnable: a function with typed parameters, run from the
platform's dialog. Treat that as given, not as a question.) Who uses it and for what decision? Where does it appear: a viewer in the viewer gallery, a
context-panel panel, a top-menu command, a file handler, an app, a cell renderer? A new plugin (what
name) or an existing one? For a new plugin whose folder is not inside a git repository, ask whether it should get
its own (recommended answer: no, most developers already keep their plugins in a repository).

**Data.** Which columns and semantic types (Molecule, Macromolecule with which notation, numbers with
units)? A sample file to develop and test with: theirs, or one from `public/packages/*/files`? How many
rows, both typical and worst case? Missing, invalid or mixed values?

**Behavior.** Write these as scenarios:
- What triggers it: the current row, the selection, the filter, mouse-over, a button?
- What exactly shows, in what order and layout?
- What happens with no current row, an empty value, an invalid value, many selected rows, 10,000
  selected rows? Many items scroll in u2's virtual lists, which draw only what is visible, so no cap is needed to
  stay fast.
- What can the user change? For a viewer, propose the properties yourself: the columns it reads (defaulting to the
  best match), and each non-obvious setting with your default. Ask only about choices whose default is unclear.
  They are saved with the layout.
- What must never happen? For example: blocking the UI, recomputing on every scroll, a dialog per error.

**Breadth.** Offer what the canonical path supports, not only the example the developer gave. "You said HELM.
I'll accept any macromolecule column and convert it through Bio. Fine?" Likewise any molecule format through
Chem, any curve format through Curves. Narrow it only if they ask.

**Limits.** How fast should each step feel (for example: under 100 ms to show a cached item, under 1 s for a
new one)? What row counts must it handle? It must not leak (this is a rule, not a question).

**Reuse.** "I plan to use `<function or renderer>` for `<part>`. It already does `<behavior>`." Confirm, or
ask which of two existing options fits. When the request needs something the platform or u2 lacks (for example a
sideways virtual strip; u2's virtual lists scroll down), say so. Recommend the closest existing component, and
name the cost of the alternative (new code to maintain). Let the developer choose. When the request says "side by
side" or "a row that scrolls sideways", put it in the question: "u2 has no list that scrolls sideways. I recommend
its VirtualGrid: cards side by side, as many per line as fit, lines scrolling down. A sideways strip would be a
scroller of our own to maintain."

**Testing.** The stand comes from dg-setup. Which scenarios must the BDD features cover? Which dataset do
they use?

## SPEC.md

Aim for the precision of `public/packages/Datagrid/README.md`
([docs/reference-plugin.md](../../../docs/reference-plugin.md)). Every state has its message, every limit says what
happens past it, and every default states its rule.

Write `<plugin folder>/SPEC.md`:

```markdown
# <Feature>
## Intent            one paragraph: who, what for, where it appears
## Data              columns, semantic types, sample file, sizes, bad values
## Behavior          Gherkin scenarios, one per behavior, with concrete values:
                     Scenario: Selecting three rows shows three cards
                       Given the table "helm_sample.csv" is open
                       When the user selects rows 1 to 3
                       Then the viewer shows 3 cards side by side
## Limits            speeds, sizes, no leaks
## Reuse plan        part → existing function/renderer/library → proof (path, or found on the stand)
## Out of scope
## Open questions    anything still unsettled, with the assumption you will make
```

Show the developer the Behavior and Reuse plan sections, with the decisions you made on your own, and ask once:
"Build this?" This is the last stop before the work is done, unless a checkpoint comes up. Change what they
correct. Then continue with **dg-develop**.
