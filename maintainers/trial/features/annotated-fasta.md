# Annotated FASTA files

The stand alias is `localhost`.

What you want, in your own words: your lab's instrument writes peptide sequences as FASTA files where each header
carries values, like `>PEP-0001|activity=5.31|batch=B7`. You want Datagrok to open these files as tables, show a
preview of them in the file browser, and save a table back to that format.

Details you have in mind, to give when asked:
- The extension is `.afasta`. Headers are `>ID|key=value|key=value`; the keys vary between files; values are numbers or
  text. The sequence follows on one or more lines, one-letter amino acid codes.
- Opened as a table: an ID column, one column per key (numbers as numbers), and a sequence column that Datagrok treats
  as peptide sequences (so the usual sequence features work).
- The preview in the file browser: the first rows of that table, with the sequences rendered as sequences.
- Saving: from a table with an ID column, a sequence column and other columns, write the same format back. Columns other
  than ID and sequence become key=value pairs.
- Files have up to 50,000 sequences. A malformed record is skipped and counted, not fatal; the user is told how many.
- You have no sample file; the agent should make one.

## Acceptance criteria

1. Registered as a file importer, a file viewer and a file exporter with the current decorator style.
2. The sequence column gets the Macromolecule semantic type and FASTA units, set explicitly, not hand-rendered.
3. Saving uses the platform's export path (a file exporter or the documented API), and a save, reopen round trip gives
   an equal table (a package test proves it).
4. Malformed records are skipped and counted, with one clear message.
5. 50,000 records import in a few seconds, without a string the size of the file being split character by character.
6. The preview UI is u2, nothing leaks when previews open and close.
7. Package tests (parsing, round trip, malformed) and a BDD feature (open the file from the file browser, see the
   preview, open it as a table) pass on the stand; published in debug mode only.
8. Process: questioned the developer before building, asked which stand, cloned public and help, wrote a spec.
