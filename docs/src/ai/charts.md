# Tablechart: making a chart

For Tablechart {{version}}. This file is for an AI tool that makes charts with Tablechart, such as from a spreadsheet or from data in a page. The docs: {{site}}get-started.html

## How Tablechart works

A chart is a `figure` with `data-chart` and a real HTML `table` in it. The table is the data. Tablechart reads it and builds an SVG chart with real text next to it. The table stays in the page, hidden for sighted users, so screen readers, search engines, translation scripts and print still have it. Without JavaScript, the table is all there is.

So a chart is HTML, not a canvas, an image or a JSON configuration. Each setting is an attribute on the figure, an option of `init()`, or a CSS variable.

## Rules

- **A `figure` with a `table`.** The element with `data-chart` is a `figure`. Its `figcaption` is the title of the chart; text after a `br` in it is the subtitle. The figure has the name of the chart for screen readers from the `figcaption`.
- **Names and series.** The first cell of each row (a `th`) is the name of the category. The other cells are its values. With more than one value column, the table has a `thead`, and its headers are the names of the series.
- **Numbers as written.** Tablechart reads the first number in each cell, and shows the text around it, such as `€ 12` or `45%`. A number has no thousands separator (`12500`, not `12,500`): a comma or a point is the decimal separator. `1.2e-5` is read in full. All numbers of a chart get the most decimals that any cell has, so `3.0` gives one decimal.
- **Missing values.** A cell without a number (such as `n/a`) has no bar, and a line has a gap there.
- **Presentation on the figure.** The table is just the data. How it is shown goes on the figure, such as `data-chart-highlight="North"` for the series that stands out. What a row or column *is* stays in the table: a total row (`data-kind="total"`), a short name (`data-short`), the groups (`data-group`) or notes (`data-note`).
- **Only the attributes in the reference below.** An attribute that is not in it does nothing.
- **The language of the page.** The `lang` attribute of `html` sets how numbers are written, such as `10.250,5` in Dutch.

## Install

With a build tool:

```js
import { init } from "@martinomagnifico/tablechart";
import "@martinomagnifico/tablechart/style.css";

init();
```

With a script tag, from jsDelivr:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@martinomagnifico/tablechart@{{version}}/dist/tablechart.css">
<script src="https://cdn.jsdelivr.net/npm/@martinomagnifico/tablechart@{{version}}/dist/tablechart.js"></script>
<script>
  Tablechart.init();
</script>
```

`init()` runs once the page has loaded, and makes a chart of every figure with `data-chart`. The scatter, candlestick and diverging charts are additional types: with a build tool, `addType("scatter", scatter)` from `@martinomagnifico/tablechart/additional-types` before `init()`; with a script tag, `tablechart-additional-types.js` after `tablechart.js`.

## A chart

```html
<figure data-chart="column">
  <figcaption><b>Apples picked</b><br>In crates, 2025</figcaption>
  <table>
    <tbody>
      <tr><th>Spring</th><td>58</td></tr>
      <tr><th>Summer</th><td>72</td></tr>
      <tr><th>Autumn</th><td>70</td></tr>
    </tbody>
  </table>
</figure>
```

With more series:

```html
<figure data-chart="line" data-chart-legend>
  <figcaption><b>Apples per tree</b></figcaption>
  <table>
    <thead>
      <tr><th>Year</th><th>North</th><th>South</th></tr>
    </thead>
    <tbody>
      <tr><th>2023</th><td>58</td><td>57</td></tr>
      <tr><th>2024</th><td>61</td><td>60</td></tr>
      <tr><th>2025</th><td>64</td><td>66</td></tr>
    </tbody>
  </table>
</figure>
```

## Where the data comes from

If the data is known when the page is made, a table in the figure is best: it is there without JavaScript too. If not, there are two other ways.

**A file or an API.** `data-chart-src` has the address, and the figure needs no table:

```html
<figure data-chart="line" data-chart-src="/data/harvest.csv">
  <figcaption><b>Harvest in tonnes</b></figcaption>
</figure>
```

- **CSV:** the first line has the names of the columns. On each line after it, the first value is the name and the others are its values. The separator is a comma, a semicolon or a tab. The address ends in `.csv` or `.tsv`, or the server sends it as CSV.
- **JSON:** `[{ "label": "Spring", "value": "58" }]`, with `"values": ["58", "30"]` for more series. With names for the columns: `{ "label": "Season", "series": ["North", "South"], "rows": [...] }`.
- **Another structure, or more columns than the chart needs:** a transform changes the data first. For JSON it gets the parsed response, for CSV a list of lines, each a list of texts, with the names of the columns in the first one. It gives back one of the structures above, or a list of lines, and it cannot be `async`:

```js
const yearAndTemperature = (lines) => lines.map(([id, year, station, temperature]) => [year, temperature]);

init({ transforms: { yearAndTemperature } });
```

```html
<figure data-chart="line" data-chart-src="/data/stations.csv" data-chart-transform="yearAndTemperature">
```

- If the data cannot load, the figure shows a message instead of a chart, and the console has the cause. A page opened as `file://` cannot read a file.

More: {{site}}data-from-a-file.html

**Python or R.** The HTML of a pandas or polars DataFrame (`df.to_html()`), or of `knitr::kable(df, format = "html", row.names = FALSE)`, goes in the figure as it is, also inside other elements. The first column has the names. An index that only numbers the rows (0, 1, 2) is left out; an index with a name has the names of the chart. Data with one row for each measurement needs a `pivot()` first, with a column for each series.

More: {{site}}data.html#a-table-from-python-or-r

**Reveal.js and Quarto.** In a presentation, the plugin makes the charts, so there is no `init()`. Its options, also `transforms`, go under `tablechart` in `Reveal.initialize()`. In Quarto, a chart is a fenced div (`::: {data-chart="line"}`), which can have a Python or R cell in it. The options go in the YAML header, under `format: revealjs: tablechart:` (such as `legend: true`), and transforms go in `window.tablechartTransforms`. See https://github.com/martinomagnifico/reveal.js-tablechart and https://github.com/martinomagnifico/quarto-tablechart.

## Which type

| Data | Type |
| --- | --- |
| Categories, such as products or regions | `column`, or `bar` for long names or many categories |
| A value over time | `line`, or `area` for a quantity |
| Parts of a whole | `donut` or `pie`, with a few parts; else a `bar`. A row with `data-kind="total"` is the number in the middle of a donut |
| One value out of a whole, such as 72% done, or a gauge | `donut` with `data-chart-scale="0 100"`: the rest of the ring is a track. `--tablechart-circle-angle: 180deg` makes a half ring, `240deg` a gauge |
| Steps between a start and an end, such as a budget | `waterfall`, with `data-kind="total"` on the total rows |
| Parts that add up per category | `column` or `bar` with `data-chart-stack` |
| Columns with a line, or two scales | `column` with `data-chart="line"` or `data-axis="right"` on a column header (combo) |
| Two values per row, and a size | `scatter` (additional type) |
| Open, high, low and close | `candlestick` (additional type) |
| Answers on a scale, such as a survey | `diverging` (additional type) |
| A radar, spider, polar area, rose or wind rose chart | `line`, `area` or `column` with `data-chart-polar` (no separate type): {{site}}types/polar.html |

Each type has a page with examples: {{site}}types/index.html

## Features

- **Legend:** `data-chart-legend`, with `"toggle"` to turn series off and on.
- **Tooltip:** on by default when a chart has to omit values; `data-chart-tooltip="true"` always, `"crosshair"` on lines, `"point"` for only the value under the pointer (a point on a line, a column or a wedge). It does not matter if the point has a marker.
- **Axis and gridlines:** `data-chart-axis` and `data-chart-grid`; the scale with `data-chart-scale`.
- **Annotations:** reference lines, brackets, trend arrows and scale breaks, as `span` elements with `data-annotation` in a `div.chart-annotations` in the figure: {{site}}features/annotations.html
- **Step by step:** `data-fragment` on the figure or a row, with Previous and Next buttons: {{site}}features/steps.html
- **Summary:** a text summary of a long table, with sentences that Tablechart fills in: {{site}}features/summary.html
- **SVG export:** `toSvg()` and `downloadSvg()` from `@martinomagnifico/tablechart/svg` (or `tablechart-svg.js`) to export a chart as a standalone vector SVG: {{site}}features/export.html#export-as-svg
- **Chart menu:** `data-chart-menu` (or `menu: true`) adds a top-right menu for the data table, CSV export and (with `useSvg(svg)`) SVG downloads. `data-chart-menu="replay"` gives a button that builds the chart again. The texts come from `menulabels`, and have translation keys such as `tablechart-menu-csv`: {{site}}features/export.html#chart-menu
- **Size:** as wide as its parent, with a height from `data-chart-aspect`; `data-chart-fit` for a box with a height, such as a dashboard tile.
- **Styling:** CSS variables; for a style in the colours of a brand, see {{site}}ai/styling.md

## A chart that works

A chart works if:

- it builds when it scrolls into view, and the console has no warnings;
- each name and number in the chart is the one in the table;
- on a phone, the chart is still readable, and values without room are in the tooltip;
- in a print preview, the chart is there (and its table, with `data-chart-table="print"`).

## Attributes

{{reference reference/attributes.pug}}

## Options of `init()`

{{reference reference/options.pug}}
