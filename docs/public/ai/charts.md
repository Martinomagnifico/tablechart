# Tablechart: making a chart

For Tablechart 2.0.9. This file is for an AI tool that makes charts with Tablechart, such as from a spreadsheet or from data in a page. The docs: https://martinomagnifico.github.io/tablechart/get-started.html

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
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@martinomagnifico/tablechart@2.0.9/dist/tablechart.css">
<script src="https://cdn.jsdelivr.net/npm/@martinomagnifico/tablechart@2.0.9/dist/tablechart.js"></script>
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

More: https://martinomagnifico.github.io/tablechart/data-from-a-file.html

**Python or R.** The HTML of a pandas or polars DataFrame (`df.to_html()`), or of `knitr::kable(df, format = "html", row.names = FALSE)`, goes in the figure as it is, also inside other elements. The first column has the names. An index that only numbers the rows (0, 1, 2) is left out; an index with a name has the names of the chart. Data with one row for each measurement needs a `pivot()` first, with a column for each series.

More: https://martinomagnifico.github.io/tablechart/data.html#a-table-from-python-or-r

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
| A radar, spider, polar area, rose or wind rose chart | `line`, `area` or `column` with `data-chart-polar` (no separate type): https://martinomagnifico.github.io/tablechart/types/polar.html |

Each type has a page with examples: https://martinomagnifico.github.io/tablechart/types/index.html

## Features

- **Legend:** `data-chart-legend`, with `"toggle"` to turn series off and on.
- **Tooltip:** on by default when a chart has to omit values; `data-chart-tooltip="true"` always, `"crosshair"` on lines, `"point"` for only the value under the pointer (a point on a line, a column or a wedge). It does not matter if the point has a marker.
- **Axis and gridlines:** `data-chart-axis` and `data-chart-grid`; the scale with `data-chart-scale`.
- **Annotations:** reference lines, brackets, trend arrows and scale breaks, as `span` elements with `data-annotation` in a `div.chart-annotations` in the figure: https://martinomagnifico.github.io/tablechart/features/annotations.html
- **Step by step:** `data-fragment` on the figure or a row, with Previous and Next buttons: https://martinomagnifico.github.io/tablechart/features/steps.html
- **Summary:** a text summary of a long table, with sentences that Tablechart fills in: https://martinomagnifico.github.io/tablechart/features/summary.html
- **SVG export:** `toSvg()` and `downloadSvg()` from `@martinomagnifico/tablechart/svg` (or `tablechart-svg.js`) to export a chart as a standalone vector SVG: https://martinomagnifico.github.io/tablechart/features/export.html#export-as-svg
- **Chart menu:** `data-chart-menu` (or `menu: true`) adds a top-right menu for the data table, CSV export and (with `useSvg(svg)`) SVG downloads. `data-chart-menu="replay"` gives a button that builds the chart again. The texts come from `menulabels`, and have translation keys such as `tablechart-menu-csv`: https://martinomagnifico.github.io/tablechart/features/export.html#chart-menu
- **Size:** as wide as its parent, with a height from `data-chart-aspect`; `data-chart-fit` for a box with a height, such as a dashboard tile.
- **Styling:** CSS variables; for a style in the colours of a brand, see https://martinomagnifico.github.io/tablechart/ai/styling.md

## A chart that works

A chart works if:

- it builds when it scrolls into view, and the console has no warnings;
- each name and number in the chart is the one in the table;
- on a phone, the chart is still readable, and values without room are in the tooltip;
- in a print preview, the chart is there (and its table, with `data-chart-table="print"`).

## Attributes

### On the figure

| Attribute | Does |
| --- | --- |
| `data-chart` | Makes the figure a chart: `column`, `bar`, `line`, `area`, `waterfall`, `donut` or `pie`, or `scatter`, `candlestick` or `diverging` from the [additional types](https://martinomagnifico.github.io/tablechart/types/additional-types.html) |
| `data-chart-animate="grow"` | How the chart builds: `grow`, each element from zero, `sweep`, in one movement, or `changes`, from the start with animation only on later changes. `false` turns off all animation. See [Animation](https://martinomagnifico.github.io/tablechart/styling/animation.html). |
| `data-chart-aspect` | Sets the height of the chart as a share of its width, such as `0.5` |
| `data-chart-autocontrast` | What Tablechart adjusts for contrast: `false`, or the parts that are off as JSON, such as `{"textcolor": false}`. See [Autocontrast](https://martinomagnifico.github.io/tablechart/styling/colours.html#autocontrast). |
| `data-chart-axis` | Adds numbers along the value axis of a column, bar, line, area or waterfall chart; a candlestick chart has them by default. `data-chart-axis="right"` puts them on the right of an upright chart, and `"left"` on the left. `data-chart-axis="false"` turns them off when the `axis` option is `true`. |
| `data-chart-checks` | The warnings in the console for this chart: `"false"`, or the parts that are off as JSON, such as `{"similarcolours": false}`. |
| `data-chart-croptext` | The line under a candlestick chart whose first candles are cropped, with `{shown}` and `{rows}`. It overrides the `croptext` option. See [Cropping](https://martinomagnifico.github.io/tablechart/types/candlestick.html#the-chart-will-be-cropped). |
| `data-chart-fit` | On a figure with a height from CSS: the chart gets smaller if it would overflow, as a photo does (less wide and less high, with its shape). With `fill`, it gets the height of the figure, and its aspect does not count. See [Fit in the figure](https://martinomagnifico.github.io/tablechart/styling/size.html#fit-in-the-figure) and [Fill the figure](https://martinomagnifico.github.io/tablechart/styling/size.html#fill-the-figure) |
| `data-chart-grid` | Adds a light line at each number of the value axis, or of both axes on a scatter chart. `data-chart-grid="false"` turns it off when the `grid` option is `true`. |
| `data-chart-group` | On a figure or an element around it: charts side by side get the same room under the chart (for the names and the legend), so their baselines line up. With a name, such as `data-chart-group="sales"`, charts in different places are one group. See [Charts side by side](https://martinomagnifico.github.io/tablechart/styling/size.html#charts-side-by-side) |
| `data-chart-group-scale` | Next to `data-chart-group`: the charts of the group share one scale, so the same value is the same height |
| `data-chart-highlight` | The series that stand out, by name or by number from 1, or a JSON list such as `["North", "East"]`. The others are shown fainter. On a chart with colours by group, the names are groups. See [Highlight a line](https://martinomagnifico.github.io/tablechart/types/line.html#highlight-a-line). |
| `data-chart-keys` | Adds translation keys to the names, starting with its value. See [Translation](https://martinomagnifico.github.io/tablechart/features/translation.html). |
| `data-chart-labels` | Puts the values of a column or bar chart `inside` or `outside` the columns or bars. On a pie, the values are inside where they fit; `outside` puts them all next to their slices. |
| `data-chart-legend` | Puts the names of the lines in a legend. `data-chart-legend="false"` turns it off. With `data-chart-legend="toggle"`, a click on a name turns its series off and on. See [Clickable legends](https://martinomagnifico.github.io/tablechart/features/legends.html#clickable-legends). |
| `data-chart-legend-place` | Where the legend goes: `below` (the default), `top` or `inside`, in a corner of the chart where it touches nothing. See [Location of the legend](https://martinomagnifico.github.io/tablechart/features/legends.html#location-of-the-legend). |
| `data-chart-lines` | The look of each next line, as a JSON list, also on an element around the figure. See [Your own order](https://martinomagnifico.github.io/tablechart/types/line.html#your-own-order) |
| `data-chart-menu` | Adds a top-right menu with table toggle, CSV export and (when `useSvg()` has been called) SVG downloads. Pass a space-separated list such as `"table csv"` to pick actions (`replay` adds a button that builds the chart again), or `"false"` to turn it off for one chart. See [Chart menu](https://martinomagnifico.github.io/tablechart/features/export.html#chart-menu). |
| `data-chart-names="false"` | Turns off the names next to the markers of a scatter chart |
| `data-chart-names-entrance` | When the names of the rows come: `together` (the default), before the build, or `in-sequence`, each with its category. See [Names with their rows](https://martinomagnifico.github.io/tablechart/styling/animation.html#names-with-their-rows). |
| `data-chart-ordered` | Says that the categories are in order (such as months), so a summary can have a change, a trend and outliers. Line, area and candlestick charts are always in order, unless they are round (`data-chart-polar`). |
| `data-chart-patterns` | Patterns on columns, bars and slices, in the built-in order without a value, or in the order of a JSON list such as `["stripes", "dots"]`. Also on an element around the figure. See [Patterns](https://martinomagnifico.github.io/tablechart/features/patterns.html). |
| `data-chart-polar` | Shows a column, line or area chart in a circle, as a radar, polar area or rose chart. See [Radial charts](https://martinomagnifico.github.io/tablechart/types/polar.html). |
| `data-chart-scale="0 100"` | Where the value axis starts and ends, or with three numbers or more, the numbers along it. On a scatter chart it is the axis up, and `data-chart-scale-y` is another name for it. On a donut or pie, the end is the whole of the ring. See [The scale](https://martinomagnifico.github.io/tablechart/styling/axes.html#the-scale). |
| `data-chart-scale-x="0 100"` | The same, for the axis across |
| `data-chart-sequence` | On an element around charts: the charts build one after the other. See [One after the other](https://martinomagnifico.github.io/tablechart/styling/animation.html#one-after-the-other). |
| `data-chart-shape="smooth"` | Makes a line or area chart a curve through every value. `data-chart-shape="straight"` makes it straight when the `shape` option is `"smooth"`. |
| `data-chart-shape="step"` | Makes each value flat across its row, in a line or area chart |
| `data-chart-src` | Reads the data from a JSON file, a CSV file or an API endpoint. See [Data from a file or API](https://martinomagnifico.github.io/tablechart/data-from-a-file.html). |
| `data-chart-stack` | Puts the values of a category on top of each other, in a column, bar, line or area chart |
| `data-chart-summary="auto"` | When the summary is shown: `always`, `print`, `auto` (in print, if the table is not printed) or `never`. See [Summary](https://martinomagnifico.github.io/tablechart/features/summary.html). |
| `data-chart-table="auto"` | When the table is shown under the chart: `always`, `print`, `auto` (in print, if the table is not too long) or `never` |
| `data-chart-ticks="false"` | Omits the ticks above the names under a line or area chart |
| `data-chart-tooltip="auto"` | The tooltip of the chart: `auto` only when the chart does not show all its values, `false` never, `true` always, `crosshair` a line through the place you hover over, with its values at the side, on a line, area or candlestick chart, `point` only the value under the pointer (a point on a line, a column or a wedge). |
| `data-chart-touchdrag` | Sets the `touchdrag` option for this chart: `false`, or JSON such as `{"angle": 45}`. See [On a touch screen](https://martinomagnifico.github.io/tablechart/features/tooltips.html#on-a-touch-screen). |
| `data-chart-transform` | The transform for the data of `data-chart-src`, by its name in the `transforms` option. `none` reads the data as it is. See [Change the data with a transform](https://martinomagnifico.github.io/tablechart/data-from-a-file.html#change-the-data-with-a-transform) |
| `data-chart-values="auto"` | The values that a line or area chart shows: `auto`, `all`, `none`, or a set such as `first last highest lowest outliers`. `auto last` shows all if they fit, and else the last. See [Shown values](https://martinomagnifico.github.io/tablechart/types/line.html#shown-values). On a stacked column, bar or diverging chart: `auto`, `parts`, `total`, `all` or `none`. See [Values in a stack](https://martinomagnifico.github.io/tablechart/types/column.html#values-in-a-stack). |
| `data-entrance-at="0.25"` | On an element that animates in: how far it is in before the charts inside it build, from `0` to `1`. See [Animated parents](https://martinomagnifico.github.io/tablechart/features/animated-parents.html). |
| `data-fragment` | On the figure, every row is a step; on a row, a column header or an annotation, that one is. See [Step by step](https://martinomagnifico.github.io/tablechart/features/steps.html). |
| `data-fragment-index` | Categories with the same index arrive on the same step |

### On a row

| Attribute | Does |
| --- | --- |
| `class` | Is copied to the bar, the value and the name of the row |
| `data-kind="total"` | Makes the row a total, in a waterfall or a donut |
| `data-short` | On the `th` of the row: a short name for under the chart, such as `Nov ’21` for `November 2021`. See [Short names](https://martinomagnifico.github.io/tablechart/features/summary.html#short-names). |
| `data-value="show"` | On the `tr` of a row: on a line or area chart, its value is always shown |

### On a column header

| Attribute | Does |
| --- | --- |
| `data-axis="right"` | On a column, line or area chart: this column gets a separate value axis, on the right, with a separate scale. See [Two value axes](https://martinomagnifico.github.io/tablechart/types/combo.html#two-value-axes). |
| `data-chart="line"` | On a column chart: shows this column as a line over the columns, on the same scale. See [Columns and a line](https://martinomagnifico.github.io/tablechart/types/combo.html#columns-and-a-line). |
| `data-group` | The cells of this column name the groups. On a bar or column chart with one series, each bar gets the colour of its group. See [Colours by group](https://martinomagnifico.github.io/tablechart/types/bar.html#colours-by-group). On a scatter chart, each group has its own colour and shape. See [Scatter](https://martinomagnifico.github.io/tablechart/types/scatter.html#groups). |
| `data-kind="focus"` | Highlights the line or the bars of this column. The others are shown fainter. `data-chart-highlight` on the figure does the same, and counts if both are there. |
| `data-line` | Makes the line `dashed`, `dotted` or `dash-dot`. See [Your own order](https://martinomagnifico.github.io/tablechart/types/line.html#your-own-order) |
| `data-marker` | Sets the marker of the line: `circle`, `square` or `diamond`, with `open` for an open marker, or `none` for no markers. See [Your own order](https://martinomagnifico.github.io/tablechart/types/line.html#your-own-order) |
| `data-note` | The cells of this column are notes, not values: each one is a note at its category on the chart. See [Notes](https://martinomagnifico.github.io/tablechart/features/annotations.html#notes). |
| `data-pattern` | Sets the pattern of the columns, bars or parts of this column: `stripes`, `backstripes`, `cross`, `dots`, `rings`, `triangles`, `none`, or an image with `url()`: an SVG, or a PNG or WebP with a transparent background. See [One series](https://martinomagnifico.github.io/tablechart/features/patterns.html#one-series) |
| `data-side` | On a diverging chart: `left` puts this column to the left of zero, `middle` makes it the neutral answer, split across zero. Without it, the column goes to the right. See [The sides](https://martinomagnifico.github.io/tablechart/types/diverging.html#the-sides). |

### On a sentence of a summary

Each sentence is an element in a `div` with the class `chart-summary`. See [Summary](https://martinomagnifico.github.io/tablechart/features/summary.html).

| Attribute | Does |
| --- | --- |
| `data-each="outliers"` | On an element in the sentence: repeats it for each outlier, or with `data-each="notes"` for each note, joined as a list |
| `data-none` | With `data-summary`: shows the sentence only if there is no result |
| `data-series="2"` | Makes the sentence about the second series. Without it, it is about the first. |
| `data-summary="range"` | Shows the sentence only if that part of the summary has a result: `extremes`, `range`, `change`, `trend`, `outliers` or `notes` |
| `data-when="up"` | With `data-summary="change"` or `"trend"`: shows the sentence only for `up`, `down` or `flat`, or for a trend also `unclear` |

### On an annotation

Each annotation is a `span` with `data-annotation`, in a `div` with the class `chart-annotations`. See [Annotations](https://martinomagnifico.github.io/tablechart/features/annotations.html).

| Annotation | Attribute | Sets |
| --- | --- | --- |
| `axis-break` | `data-from, data-to` | The part of the scale that is made smaller |
| `axis-break` | `data-mark` | How the break is shown: two slanted lines by default, or `zigzag`. See [Scale break](https://martinomagnifico.github.io/tablechart/features/scale-break.html). |
| `axis-break` | `data-size` | The share of the height that part gets, as a percentage |
| `bracket` | `data-from, data-to` | The categories the bracket runs between. The first category is `1`. |
| `quadrant` | `data-corner` | On an element in the annotation: the corner of its name, such as `top right` |
| `quadrant` | `data-x, data-y` | On a scatter chart: where the line up and the line across are, as a number, `mean` or `median`. Without them, the middle of the axis. |
| `reference` | `data-axis="y"` | On a scatter chart, puts the line across, at a value on the axis up |
| `reference` | `data-line` | `dotted` makes the line dotted. It is dashed by default. |
| `reference` | `data-name` | A line among names that are numbers: a number, `mean` or `median`, with each name counted as often as its value |
| `reference` | `data-value` | A line at a value on the value axis: a number, `mean` or `median` of the values |
| `trend` | `data-at` | Where the label is along the arrow, from `0` to `1` |
| `trend` | `data-years` | The number of years, to check the yearly rate you wrote |
| All | `data-series` | The line the annotation uses, on a chart with several lines. The first line is `1`. |

### Set by Tablechart

Tablechart adds these attributes. You can use them in CSS.

| Attribute | On | Says |
| --- | --- | --- |
| `data-left-out` | Values | The chart has to omit the value, for lack of room |
| `data-marker, data-open` | Markers | The shape of the marker, and if it is open |
| `data-row` | Bars, values | The category, counted from 1 |
| `data-series` | Lines, markers, bars, values, names | The series, counted from 1 |
| `data-slice` | Donut slices | The slice, counted from 1 |

For the options of `init()`, see [Options](https://martinomagnifico.github.io/tablechart/reference/options.html).

## Options of `init()`

### Set options

The options go to `init()`. Options that you leave out keep their default. Most options also have an attribute for one figure, such as `data-chart-legend` for `legend`. If a figure has the attribute, the attribute wins over the option.

In a presentation, the plugin calls `init()`, so there is no call of your own. With [reveal.js-tablechart](https://github.com/martinomagnifico/reveal.js-tablechart), the same options go in `tablechart` in the settings of Reveal:

With [quarto-tablechart](https://github.com/martinomagnifico/quarto-tablechart), they go under `tablechart` in the YAML header:

YAML cannot have functions, so in Quarto `transforms` go in `window.tablechartTransforms`. Some options have another default in a presentation, such as `controls` (`false`) and `replay` (`true`).

### All options

| Option | Default | Sets |
| --- | --- | --- |
| `animate` | `true` | How a chart builds. `false` shows it whole, without animation. `"changes"` shows it whole from the start and still animates toggles, highlights and value changes. `"grow"` grows each element from zero, `"sweep"` reveals the chart in one movement. `data-chart-animate` on a figure sets it for one chart. |
| `aspect` | `0.38` | The height of a chart as a share of its width. `data-chart-aspect` on a figure sets it for one chart. |
| `autocontrast` | `true` | What Tablechart adjusts for contrast: `true` all, `false` nothing, or an object with the parts that are off, such as `{ textcolor: false }`. `data-chart-autocontrast` on a figure sets it for one chart. See [Autocontrast](https://martinomagnifico.github.io/tablechart/styling/colours.html#autocontrast). |
| `axis` | `false` | If `true`, a column, bar, line, area or waterfall chart has numbers along its value axis. If `"right"`, they are on the right of a column, line, area or waterfall chart. `data-chart-axis` on a figure sets it for one chart. |
| `barfill` | `0.58` | The share of its category that a bar takes, up to `--tablechart-bar-max` |
| `checks` | `true` | The warnings in the console: `true` all, `false` none, or an object with the parts that are off: `contrast` and `similarcolours`. `data-chart-checks` on a figure sets it for one chart. |
| `controls` | `true` | Previous and Next buttons under a chart that steps. `false` leaves them out. See [Step by step](https://martinomagnifico.github.io/tablechart/features/steps.html). |
| `croptext` | `"Showing the last {shown} of {rows} rows. The table still contains all rows."` | The line under a chart whose first candles are cropped, with `{shown}` and `{rows}`: a text for all charts, or an object with a text per chart type and `default` for the others, such as `{ candlestick: "…", default: "…" }`. `data-chart-croptext` on a figure sets it for one chart. See [Cropping](https://martinomagnifico.github.io/tablechart/types/candlestick.html#the-chart-will-be-cropped). |
| `debug` | `false` | If `true`, Tablechart shows messages in the console, with how long each chart takes to build and to draw. A chart that takes more than 50 ms gets a warning, and series that look nearly the same get one too. The contrast check runs without it too. See [Contrast](https://martinomagnifico.github.io/tablechart/accessibility/contrast.html). |
| `entrance` | `0.5` | How far an element that animates in is in before its chart builds: `0` when it starts moving, `1` when it is in. `data-entrance-at` on the element sets it for one element. |
| `grid` | `false` | If `true`, a chart has a light line at each number of its value axis, or of both axes on a scatter chart. `data-chart-grid` on a figure sets it for one chart. |
| `keyslabel` | `"Chart. The arrow keys show the values of each row; the table has all values."` | The name of a chart with a tooltip or crosshair for screen readers, when the chart is in the tab order. See [Keyboard](https://martinomagnifico.github.io/tablechart/accessibility/keyboard-and-print.html#keyboard). |
| `labels` | `"outside"` | Where the number of a column or bar goes: `"outside"`, above the column or after the bar, or `"inside"`. `data-chart-labels` on a figure sets it for one chart. |
| `langattribute` | `"data-i18n"` | The attribute for translation keys. `false` adds no translation keys. |
| `legend` | `false` | If `true`, the names of the lines are in a legend under the chart. If `"toggle"`, a click on a name also turns its series off and on. `data-chart-legend` on a figure sets it for one chart. |
| `legendPlace` | `"below"` | Where the legend goes: `"below"` the chart, at the `"top"`, or `"inside"` the chart, in a corner where it touches nothing (else below). `data-chart-legend-place` on a figure sets it for one chart. See [Location of the legend](https://martinomagnifico.github.io/tablechart/features/legends.html#location-of-the-legend). |
| `lines` | `null` | The look of each next line, instead of the 24 default looks: a list of items with `marker`, `open` and `line`. `data-chart-lines` on a figure or an element around it sets it for those charts. See [Your own order](https://martinomagnifico.github.io/tablechart/types/line.html#your-own-order). |
| `loaderror` | `"The data for this chart could not be loaded."` | The message in a figure whose data could not load. See [Data that cannot load](https://martinomagnifico.github.io/tablechart/data-from-a-file.html#data-that-cannot-load). |
| `locale` | Not set | The language for numbers, such as `"nl"`. If not set, the `lang` attribute of the page is used. |
| `menu` | `false` | A small top-right menu with data table, CSV and (when `useSvg()` has been called) SVG download actions: `true`, `false`, or a list of `"replay"`, `"table"`, `"csv"`, `"svg"` and `"plot"`. `data-chart-menu` on a figure sets it for one chart. See [Chart menu](https://martinomagnifico.github.io/tablechart/features/export.html#chart-menu). |
| `menulabels` | `{}` | Custom text for the chart menu button and its items (`button`, `replay`, `showTable`, `hideTable`, `csv`, `svg`, `plot`), for other languages |
| `names` | `true` | If `false`, a scatter chart shows no names next to its markers, and the tooltip shows them. `data-chart-names` on a figure sets it for one chart. |
| `namesEntrance` | `"together"` | When the names of the rows come: `"together"`, before the build, or `"in-sequence"`, each with its category. `data-chart-names-entrance` on a figure sets it for one chart. See [Names with their rows](https://martinomagnifico.github.io/tablechart/styling/animation.html#names-with-their-rows). |
| `nextlabel` | `"Next"` | The text of the Next button |
| `patterns` | `false` | Patterns on columns, bars and slices: `true` for the built-in order, or a list such as `["stripes", "dots"]`. Needs the script of the patterns. `data-chart-patterns` on a figure or a parent sets it for those charts. See [Patterns](https://martinomagnifico.github.io/tablechart/features/patterns.html). |
| `polar` | `false` | Column, line and area charts in a circle, as radar, polar area and rose charts. `data-chart-polar` on a figure sets it for one chart. See [Radial charts](https://martinomagnifico.github.io/tablechart/types/polar.html). |
| `previouslabel` | `"Previous"` | The text of the Previous button |
| `replay` | `false` | If `true`, a chart builds again each time it scrolls back into view |
| `ringfill` | `0.42` | The share of the radius of a donut that the ring takes. A pie takes the whole radius. |
| `selector` | `"[data-chart]"` | The figures that become charts |
| `shape` | `"straight"` | How a line or area chart runs from one value to the next: `"straight"`, `"step"` or `"smooth"`. `data-chart-shape` on a figure sets it for one chart. |
| `stephint` | `"step of the chart"` | Text for screen readers after the text of each button, so they hear "Next step of the chart" |
| `summary` | `"auto"` | When the summary is shown: `"always"`, only in `"print"`, in print if the table is not printed (`"auto"`), or `"never"`, for screen readers only. `data-chart-summary` on a figure sets it for one chart. See [Summary](https://martinomagnifico.github.io/tablechart/features/summary.html). |
| `table` | `"never"` | When the table is shown under the chart: `"always"`, only in `"print"`, in print if the table is not too long (`"auto"`), or `"never"`. `data-chart-table` on a figure sets it for one chart. See [In print and PDF](https://martinomagnifico.github.io/tablechart/accessibility/keyboard-and-print.html#in-print-and-pdf). |
| `tablelimit` | `15` | With `table: "auto"`, the most values a printed table has, rows times value columns. A longer table is not printed, and the summary is printed instead. See [Summary](https://martinomagnifico.github.io/tablechart/features/summary.html#on-paper). |
| `threshold` | `0.5` | How much of a chart must be in view before it builds, from `0` to `1` |
| `ticks` | `true` | A tick above each name under a line or area chart, at the place of its category. `data-chart-ticks` on a figure sets it for one chart. |
| `tooltip` | `"auto"` | A tooltip with the values of a category, if you hover over its place in the chart or tap it. `"auto"`: only on a chart that does not show all its values. `true`: always. `false`: never. `"crosshair"`: on a line or area chart, a line through the place you hover over, with its values at the side; on other charts, a tooltip. `"point"`: only the value under the pointer (a point on a line, a column or a wedge). `data-chart-tooltip` on a figure sets it for one chart. |
| `tooltipparent` | `null` | Where the tooltip goes in the page: an element or a selector. By default it is the end of `body`. In an element that is scaled (such as the slides of a presentation), the tooltip has the same scale. |
| `totallabel` | `"Total"` | The name of the total of a donut without a total row, for screen readers |
| `touchdrag` | `true` | With a tooltip or crosshair, a finger that starts to move sideways over the chart, or presses it for a moment, drags along the chart (also up and down), and the page does not scroll. `false` turns it off. An object changes the angle, the distance and the time of the press, such as `{ angle: 45, distance: 8, hold: 500 }`. `data-chart-touchdrag` on a figure sets it for one chart. See [On a touch screen](https://martinomagnifico.github.io/tablechart/features/tooltips.html#on-a-touch-screen). |
| `transform` | `null` | The name of the transform for every figure with `data-chart-src` and no `data-chart-transform`. |
| `transforms` | `{}` | Functions that turn JSON or CSV in another structure into rows, by name. A figure picks one with `data-chart-transform`. See [Change the data with a transform](https://martinomagnifico.github.io/tablechart/data-from-a-file.html#change-the-data-with-a-transform) |
| `values` | `"auto"` | The values that a chart shows. On a line or area chart: `"auto"`, `"all"`, `"none"`, or a set such as `"first last highest lowest outliers"`. On a stacked column, bar or diverging chart: `"auto"`, `"parts"`, `"total"`, `"all"` or `"none"`. `data-chart-values` on a figure sets it for one chart. See [Shown values](https://martinomagnifico.github.io/tablechart/types/line.html#shown-values) and [Values in a stack](https://martinomagnifico.github.io/tablechart/types/column.html#values-in-a-stack). |
| `watch` | `true` | If `false`, a chart does not build when it scrolls into view. A script then calls `show()` and `hide()`. See [Build from a script](https://martinomagnifico.github.io/tablechart/reference/api.html#build-from-a-script). |

For the attributes on a chart, see [Attributes](https://martinomagnifico.github.io/tablechart/reference/attributes.html). For what `init()` returns, see [API](https://martinomagnifico.github.io/tablechart/reference/api.html).

## About Tablechart

Tablechart is free and open source, with the MIT license. The code, the issues and the releases are on GitHub: https://github.com/martinomagnifico/tablechart

If someone wants to support Tablechart, there is a Ko-fi page: https://ko-fi.com/martinomagnifico. A star on GitHub is also welcome.
