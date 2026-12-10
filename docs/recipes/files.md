# Files: viewers, importers, exporters

Public skills: **create-file-viewer**. Help: `help/develop/how-to/files/create-custom-file-viewers.md`,
`help/develop/how-to/files/file-handlers.md`, `help/develop/how-to/files/file-exporters.md` and
`help/develop/how-to/files/folder-content-preview.md`.

## File viewer: preview a file in the file browser

- **Example:** `public/packages/EpsViewer/src/package.ts`:
  `@grok.decorators.fileViewer({fileViewer: 'eps'}) static previewEps(file: DG.FileInfo): DG.View`. It returns the
  view at once and fills it as `file.readAsBytes()` arrives.
- **Several extensions:** `fileViewer: 'mol,mol2,cif'` (`public/packages/BiostructureViewer/src/package.ts`).
- **A common extension** (`txt`, `csv`) that is yours only for some files: add `fileViewerCheck: 'Pkg:checkFn'`, a
  function `(content: string) => boolean` (`public/packages/Plates/src/package.ts`).
- **With u2:** `public/packages/Jmp/src/formats/jmp/jmp-viewer.ts` builds the preview in a `ViewHost`.
- **Folder preview:** `@grok.decorators.folderViewer` (`public/packages/Plates/src/package.ts`).

## File importer (parser): open a format as tables

- **Examples:**
  - binary: `public/packages/Jmp/src/package.ts`,
    `@grok.decorators.fileHandler({ext: 'jmp'})`, with input `@grok.decorators.param({type: 'list'}) bytes: Uint8Array`;
  - text: `public/packages/Dendrogram/src/package.ts` (`ext: 'nwk, newick'`, a `string` input).
- **Return:** `DG.DataFrame[]`, or `[]` when the handler opens its own view.
- **A viewer too:** a plugin can register both a viewer and an importer for one extension. The shell prefers the
  viewer for a file opened from disk (the comment in `public/packages/Jmp/src/package.ts`).
- **Tests:** golden files in the plugin's `files/` and `expectTable`. Jmp's tests are in `public/packages/Jmp/src/tests/`.
- **Semantic types:** set them on columns you know (molecules, sequences, curves) instead of relying on detection.

## File exporter (saver): "Save as" for the current table

- **Example:** `public/packages/Arrow/src/package.ts`:
  `@grok.decorators.fileExporter({description: 'Save as Parquet'})` downloads with
  `DG.Utils.download(name, bytes)`. The description becomes the menu text in the export menu.
- A molecule or sequence format: get the values in the needed notation through Chem or Bio
  ([../domains/](../domains/README.md)). Never convert by hand.
- **Exporter edge cases to test**, each as a save, reopen and compare round trip:
  - missing values;
  - separators, quotes and line breaks inside values;
  - leading zeros and other number-like text;
  - column names differing only in case, or with spaces and symbols;
  - very long values, Unicode;
  - an empty table, a filtered table (does it save all rows or the filtered ones? Decide and say).

## Traps

- **A file handler gets the file's content, not its name or path.** A message from the importer cannot name the
  file. The table it returns gets the file's name from the platform.
- **When an extension has a file viewer, double-clicking a file in Browse keeps the preview's view as the opened
  view.** A preview that shows only part of the data (say, the first 100 rows) then becomes the user's table. Make
  the preview the full table, or make sure opening goes through the importer.
- **Reused parsers have edge cases.** Test them with your format's: no final newline, `\r\n` line ends, empty
  records, huge lines ([../domains/bio.md](../domains/bio.md) has one for FASTA).
- Read big files as bytes and parse in chunks or a worker. Do not make one string of a 1 GB file.
- Leave the table's name to the platform: it names an importer's table after the file. Set the columns' semantic
  types and units yourself.
- **Keep codes as text.** Convert a column to numbers only when every value is a plain number. Values like `007`,
  `+5`, `1e3` used as codes, or IDs made of digits must round-trip unchanged: a lab's batch `007` saved back as `7`
  is data loss.
- BDD: `public/packages/Jmp/bdd/features/preview.feature` and `public/packages/Dendrogram/bdd/features/files/` test
  file previews through the UI.
