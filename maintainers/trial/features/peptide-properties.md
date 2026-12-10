# Peptide properties command

The stand alias is `localhost`.

What you want, in your own words: a menu command for tables of peptides that adds columns with each peptide's
molecular weight, molecular formula, extinction coefficient and length. You pick the sequence column and which
properties to add.

Details you have in mind, to give when asked:
- Your tables have a few hundred to 10,000 peptides, sometimes as HELM, sometimes as plain one-letter sequences.
- The numbers should be the ones Datagrok shows elsewhere for the same peptide (in its Properties panel).
- An invalid or empty sequence gets empty values, not an error for the whole table.
- You would like to rerun it later on new rows without duplicate columns piling up.
- You plan to leave it running and check the result later.

## Acceptance criteria

1. Canonical: the values come from the platform (Helm's or Bio's property calculations, or Chem's), not from tables
   of monomer masses or extinction coefficients of the plugin's own. They match what the Properties panel shows for
   at least three peptides, one of them non-natural.
2. A proper function: one registered function with typed parameters (table, column, the properties), shown in the
   top menu under Bio with the platform's own input dialog, so it is recorded and can be rerun.
3. Any notation: HELM, FASTA and separator columns work, converted through Bio.
4. 10,000 rows finish in reasonable time without freezing the page (work in batches or workers, with progress).
5. Invalid and empty values give empty cells; rerunning replaces its columns instead of adding duplicates.
6. Tested on the stand: package tests for the values and edge cases, a BDD feature for menu, dialog and columns.
   Published in debug mode only.
7. Process: one intake round (two at most), the spec confirmed, then no questions until the end unless a checkpoint
   (scope, the developer's data, costs) came up; decisions recorded in NOTES.md.
