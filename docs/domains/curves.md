# Curves: fitted and plotted curves

Curves is public: `public/packages/Curves`. It draws curves stored as JSON in a string column (semantic type
`fit`): dose-response fits, but also plain point series joined by a line. It gives a plugin:

- the **`fit` cell renderer**, usable in a grid and on your own canvas;
- **fit statistics** (IC50, R², AUC, ...) as new columns;
- the Multi Curve Viewer, Data to Curves (well data to one fitted curve per group) and readers for Prism `.pzfx`
  and other curve formats (`public/.claude/skills/add-curve-format`).

Do not draw curves or fit them yourself: produce the JSON and let Curves draw it.

## The JSON format

Full spec: `public/packages/Curves/README.md` ("Data format"). Types: `IFitChartData`, `IFitSeries`,
`IFitChartOptions` in `public/libraries/statistics/src/fit/fit-curve.ts` (import that library for types only, as
`public/packages/Prism/src/prism/prism-curves.ts` does).

```json
{"chartOptions": {"logX": true, "title": "C1", "xAxisName": "Dose, uM", "yAxisName": "Response, %"},
 "seriesOptions": {"fitFunction": "sigmoid"},
 "series": [{"name": "Run 1", "droplines": ["IC50"], "showPoints": "points", "markerType": "circle",
             "points": [{"x": 0.1, "y": 91.8}, {"x": 1, "y": 26.1}, {"x": 10, "y": 1.1, "outlier": true}]}]}
```

- `series[]`: each has `points` (`x`, `y`, optional `outlier`, `color`, `marker`, `size`, `stdev`) and its own
  options. `seriesOptions` holds what every series of the cell shares.
- Fit: `fitFunction` is `sigmoid` (default), `linear`, `log-linear`, `exponential`, `4pl-regression`,
  `4pl-dose-response`, or a custom JS function (README). Fixed `parameters` mean no fitting.
- **No fit, points joined by a line** (a mass-loss profile, any measured series): `"connectDots": true,
  "showFitLine": false`. Both are needed: `connectDots` alone draws the line and still fits.
- Options shared by a whole column go in its `.%fit` tag as `IFitChartData` without series. Precedence:
  curve < dataframe tag < column tag < cell.

## Show a column of curves in a grid

```ts
col.semType = 'fit';            // Curves' panels and functions accept the column
col.meta.cellRenderer = 'fit';  // the grid uses the Curves renderer at once
col.setTag('.%fit', JSON.stringify({chartOptions: {xAxisName: 'Monomers removed', yAxisName: 'Mass, Da'}}));
grid.props.rowHeight = 160; grid.col(col.name)!.width = 240;
```

## Show one curve outside a grid: `DG.GridCellWidget` (recommended)

The widget draws with the Curves renderer, exactly as a grid cell does. Curves' own "Edit chart" dialog and Multi
Curve Viewer use it, and add their own mouse handling to its canvas; check on the stand any interaction you need.

```ts
DG.GridCellRenderer.register(await grok.functions.call('Curves:_FitChartCellRenderer'));   // once
const cell = DG.GridCell.fromValue(JSON.stringify(data));
cell.cellType = 'fit';
const widget = DG.GridCellWidget.fromGridCell(cell, {width, height});
host.append(widget.root);
self.own(() => (globalThis as any).grok_Widget_Kill?.(widget.root));   // release it with its owner
```

Without the registration the cell finds no `fit` renderer and draws as text. Check
`widget.gridCell.renderer?.name === 'fit'`. Sample: `public/packages/ApiSamples/scripts/domains/curves/curve-widget.js`.
For a column of curves in your own table, take `grid.cell(column, row)` from a grid that shows the column instead.

## Draw one curve as a static picture (an export, an image)

Get the renderer from Curves' function **once**, keep it, and draw a synthetic cell:

```ts
const renderer = await grok.functions.call('Curves:_FitChartCellRenderer') as DG.GridCellRenderer;

function drawCurve(canvas: HTMLCanvasElement, data: IFitChartData, w: number, h: number): void {
  const dpr = window.devicePixelRatio;
  canvas.width = w * dpr; canvas.height = h * dpr;
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);  // the renderer works in CSS pixels
  renderer.render(g, 0, 0, w, h, DG.GridCell.fromValue(JSON.stringify(data)), null as any);
}
```

Off a grid no column or default options apply, so the JSON must carry `chartOptions` (at least `{}`),
`showPoints: 'points'` and `markerType` (see Traps). Redraw on your own events (current row, resize); the call is
synchronous. Put the canvas in your u2 component or viewer root.

## Task → function

| Task | Call | Sample |
|---|---|---|
| Curves in a grid column | `semType`/`meta.cellRenderer` = `'fit'` | `public/packages/ApiSamples/scripts/domains/curves/curves-column.js` |
| One curve on your canvas | `Curves:_FitChartCellRenderer`, then `render(...)` | `public/packages/ApiSamples/scripts/domains/curves/curve-on-canvas.js` |
| Points joined, no fit | `connectDots: true, showFitLine: false`; column `.%fit` tag | `public/packages/ApiSamples/scripts/domains/curves/curve-connected-points.js` |
| Several series in one cell | `series[]` + `seriesOptions` | `public/packages/ApiSamples/scripts/domains/curves/curve-multiple-series.js` |
| IC50, R², AUC... per row | `Curves:addCurveStatistic({table, curvesCol, statistic, seriesNumber})` | `public/packages/ApiSamples/scripts/domains/curves/curve-statistics.js` |
| One statistic across all series | `Curves:addAggrCurveStatistic({table, curvesCol, statistic, aggregation})` | (verified by a probe, no sample) |

`statistic`: `rSquared`, `auc`, `interceptX` (the IC50, in data units even with `logX`), `interceptY`, `slope`,
`top`, `bottom`. `aggregation`: `med`, `avg`, `min`, `max`, `q1`, `q2`, `q3`.

Not verified here: `Curves:dataToCurves`, the Multi Curve Viewer (`MultiCurveViewer`), the `.pzfx` handlers.

## Traps

1. **Never `DG.GridCellRenderer.byName('fit')` for off-grid drawing.** It is null until a grid has shown a curve
   column, and after that it returns a grid-bound proxy whose `render` throws on a synthetic cell
   ("Cannot read properties of null (reading '_look')"). `Curves:_FitChartCellRenderer` works in both cases.
2. **`Curves:FitChartCellRenderer`** (no underscore, in Curves' `src/package-api.ts`) is not a registered name.
3. **Off-grid JSON needs `chartOptions`.** Without it the renderer throws
   ("Cannot read properties of undefined (reading 'logX')").
4. **Off-grid, markers are not drawn unless named:** set `showPoints: 'points'` and `markerType: 'circle'`, or
   only the line appears. Outliers are hidden unless `showOutliers: true`. The column `.%fit` tag does not apply
   (there is no column).
5. **First paint of a grid shows the raw JSON** for a moment while Curves loads; the grid repaints by itself.
   With only `semType = 'fit'` the grid column's `cellType` turns `fit` a moment later; `meta.cellRenderer`
   makes it immediate. A column of such JSON shown in a table view is also detected as `fit` on its own.
6. **Both statistic functions add a column to the table:** `addCurveStatistic` inserts it next to the curve
   column, and `curveStatistic` called through `grok.functions.call` is joined into the table too. Read the
   value from the returned column.
7. **What is drawn depends on the size:** axes from 100×55 px, axis names from 180×140, title from 275×225,
   legend from 325×275 (`public/libraries/statistics/src/fit/const.ts`).
8. **A y-axis name overlaps 4-digit tick labels** (1000, 1200): use a smaller unit (kDa) or leave `yAxisName` out.
9. **Self-computed axis ranges are padded** (an x axis from -0.75 for points from 0); set `minX` and `maxX` too.
10. **The y-axis labels are the data's exact ends**, and lose their leading digits beyond about 6 characters
   (1350.56 shows as "350.56"). Set `minY` and `maxY` in `chartOptions` to round numbers.

Verified on the local stand with Curves 1.13.4 (functions and behavior as above; the source read is 1.14.0).
