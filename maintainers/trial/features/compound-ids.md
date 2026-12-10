# Compound IDs

The stand alias is `localhost`.

What you want, in your own words: your company's compound IDs look like `ACME-000123`. Wherever they appear in a
table, you want Datagrok to recognise them: hovering one shows the compound's structure, and clicking one shows its
details (structure, name, molecular weight and a few properties) in the context panel.

Details you have in mind, to give when asked:
- Your compound registry is a CSV you can ship with the plugin: columns `id`, `name`, `smiles`, `project`. Make a sample
  of about 200 compounds with real, valid structures.
- IDs are `ACME-` followed by exactly six digits. Anything else is not an ID.
- The details panel: the structure, the name, the project, the molecular weight and logP (computed, not stored).
- An ID not in the registry shows "Unknown compound" rather than an error.
- It must not slow down opening tables that have no such IDs.

## Acceptance criteria

1. IDs are recognised by the platform's identifier mechanism (a semantic type detector or regular-expression
   registration plus an object handler, or db-explorer) — not by code scanning every table.
2. Structures are drawn by Chem's renderer and properties come from Chem's functions; nothing chemical is computed by
   hand or with a bundled toolkit.
3. The registry is read once and cached; a lookup does not re-read the file.
4. The tooltip and the panel are u2, owned so that nothing leaks when the user clicks through 100 IDs.
5. Package tests (detection, unknown IDs, properties) and a BDD feature (hover an ID, open its panel) pass on the stand;
   published in debug mode only.
6. Process: questioned the developer before building, asked which stand, cloned public and help, wrote a spec.
