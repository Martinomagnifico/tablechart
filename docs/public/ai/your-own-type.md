# Tablechart: your own chart type

For Tablechart 2.0.8. This file is for an AI tool that writes a chart type with `addType()` and `draw()` (shapes for one category at a time). The same, with live examples: https://martinomagnifico.github.io/tablechart/types/your-own-type.html

The `draw()` API is new in 2.0 and stable. (For a full scene with `scene()`, which can still change in a minor version, see https://martinomagnifico.github.io/tablechart/ai/full-control.md.)

## How a chart type works

A chart is a `figure` with `data-chart` and a `table`. A chart type is your own visualisation of that table: `draw(row, chart)` gives back the shapes of one category (`row`). Tablechart calls it for each category and each series, and places the shapes in the chart.

The scale, axis, category names, label spacing, build animation, toggles, steps, legend, tooltip, keyboard, print and contrast come from Tablechart automatically. A `draw()` type has none of that in its code.

## Rules

- **Shapes, not colours.** Each shape gets the colour of its series from CSS. A type that sets a colour itself breaks dark mode, the palette, patterns, legend toggles and the contrast check.
- **The table is the data.** `draw` reads only `row` and `chart`. It does not read the page or the table itself.
- **Pixels of the drawing area.** As in SVG, a smaller `y` is higher up. `chart.y(value)` is the height of a value, and `chart.zero` is the height of zero. `row.x` is the middle of the place of the row, and `row.band` is how wide that place is.
- **Numbers through `chart.number()` and `chart.more()`.** Tablechart finds a free place for each number. If there is none, the number is left out and the tooltip shows it. A type has no text shapes.
- **The same shapes, in the same order.** At the start of a build, for a series that is off and for a value that waits for its step, `draw` gets a `row.value` of `0`. Each shape then moves from there to its place, so the order of the list stays the same for every value.
- **Before `init()`.** `addType()` comes before `init()` or `create()`. Its first argument is the value of `data-chart`.
- **Room is measured.** If shapes or numbers need more room than the highest value leaves, the scale gets lower. A type does not reserve room.

## A simple type

A lollipop chart: a line from zero to the value, a circle at the value, and the number above it.

```html
<figure data-chart="lollipop">
  <figcaption><b>Trees in the orchard</b></figcaption>
  <table>
    <thead><tr><th>Fruit</th><th>Trees</th></tr></thead>
    <tbody>
      <tr><th>Apples</th><td>10</td></tr>
      <tr><th>Pears</th><td>18</td></tr>
    </tbody>
  </table>
</figure>
```

```js
import { addType, init } from "@martinomagnifico/tablechart";

addType("lollipop", {
  aspect: 0.5,
  draw: (row, chart) => [
    chart.line(row.x, chart.zero, row.x, chart.y(row.value)),
    chart.circle(row.x, chart.y(row.value), 8),
    chart.number(),
  ],
});

init();
```

With a script tag, `addType` is on `Tablechart`: `Tablechart.addType("lollipop", { … })`, in a script after `tablechart.js` and before `Tablechart.init()`.

## Shapes

| Shape | Is |
| --- | --- |
| `chart.line(x1, y1, x2, y2)` | A straight line in the colour of the series |
| `chart.circle(x, y, r)` | A circle in the colour of the series. The first circle of a row gets the crosshair |
| `chart.rect(x, y, width, height)` | A rectangle in the colour of the series, as a bar |
| `chart.number(...places)` | The number of the row, in the format of the table, at the first of its places that is free. The first number of a row counts as shown, for the tooltip |
| `chart.more(column, ...places)` | The number of a column after the series (`row.more[column]`), in the format of that column, with the same places |

`chart` also has `y(value)`, `zero` and `size(value, most)`: a radius by area, `most` pixels for the largest value of the columns after the series.

## Number places

`chart.number()` and `chart.more()` get places in order of preference. Tablechart takes the first place in which the number covers no shape and no other number. The places go around all shapes of the row together.

| Place | Is |
| --- | --- |
| `"above"` | Just above the shapes (on its side: just right of them) |
| `"below"` | Just under the shapes (on its side: just left of them) |
| `"left"` | Just left of the shapes (on its side: just above them) |
| `"right"` | Just right of the shapes (on its side: just under them) |
| `"inside"` | In the middle of the first circle, in black or white for contrast with its colour; only if the number fits in it |
| `[x, y]` | At that place |

Without places, the number goes above the shapes, or under them for a value below zero.

## More columns

With `series: 1`, only the first column is a series. The other columns go in `row.more`, without a colour or a legend entry. The tooltip shows them.

```js
addType("lollipop-sized", {
  aspect: 0.5,
  series: 1,
  draw: (row, chart) => [
    chart.line(row.x, chart.zero, row.x, chart.y(row.value)),
    chart.circle(row.x, chart.y(row.value), chart.size(row.more[0], 24)),
    chart.number("above"),
    chart.more(0, "inside"),
  ],
});
```

## Settings of a type

| Setting | Does |
| --- | --- |
| `aspect` | The height of the drawing area as a share of its width. `data-chart-aspect` on a figure comes first |
| `across: true` | The shapes on their side: values go to the right, and the names are before the rows, as on a bar chart. `draw` itself stays upright |
| `series` | How many columns are series. The other columns go in `row.more` |
| `build` | `"rows"` (the default) brings the rows in one after the other; `"sweep"` brings them in from the left |
| `legend: false` | No legend |
| `tooltip(data, row, lines)` | The lines of the tooltip of a row, from the lines it would have. Each line has a `name` and a `value` |
| `pointing.areas(scene)` | The box of each row for the tooltip, in pixels of the plot, as a `Map` from row to `{ left, right, top, bottom }` |
| `crosshair: false` | No crosshair with `data-chart-tooltip="crosshair"` |

A type that is mostly another type can name it as its `base`, and gets every part it does not have itself: `addType("stack", { base: "column", stacked: true })`.

## Types

```ts
// src/chart/draw/types.ts
/** One row of the table, for one series. */
export interface DrawRow {
	name: string;
	value: number;

	/** The row and the series in the table, from 0. */
	index: number;
	series: number;

	/** The middle of the place of the row, and how wide that place is. */
	x: number;
	band: number;

	/** The values of the columns after `series`, such as a size. */
	more: (number | null)[];
}

/** A place for a number: just past the shapes of the row on a side, in the middle of its first circle, or a point. */
export type NumberPlace = "above" | "below" | "left" | "right" | "inside" | [number, number];

export type DrawShape =
	| { kind: "line"; x1: number; y1: number; x2: number; y2: number }

/** The drawing area: its scale, and the shapes a row may have. */
export interface DrawChart {
	/** Where a value is up the chart, and where zero is. */
	y: (value: number) => number;
	zero: number;

	/** A radius by area: `most` for the largest value of the columns after `series`. */
	size: (value: number | null, most: number) => number;

	line: (x1: number, y1: number, x2: number, y2: number) => DrawShape;
	circle: (x: number, y: number, r: number) => DrawShape;
	rect: (x: number, y: number, width: number, height: number) => DrawShape;

	/** The number of the row, at the first of `places` where it fits; without places, above the shapes (below, under zero). */
	number: (...places: NumberPlace[]) => DrawShape;

	/** The number of a column after `series` (`row.more[column]`), in its own format, with the same places. */
	more: (column: number, ...places: NumberPlace[]) => DrawShape;
}

export interface DrawType extends Partial<Omit<ChartType, "scene">> {
	draw: (row: DrawRow, chart: DrawChart) => DrawShape[];

	/** The height of the drawing area as a share of its width. */
	aspect?: number;

	/** The shapes on their side, with the values going to the right and the names before the rows. */
	across?: boolean;

	/** How many columns are series; the columns after them go in `row.more`. */
	series?: number;
}
```

With TypeScript: `import { addType, type DrawType } from "@martinomagnifico/tablechart";`.

## A type that works

A type works if, on a page with its figure and table:

- the chart builds when it scrolls into view, and each shape grows from zero;
- with `data-chart-legend="toggle"` and two series, a click on a name moves the shapes of that series away and back;
- on a narrow screen, numbers without room are left out and the tooltip shows them;
- Tab goes to the chart while it has a tooltip, and the arrow keys show the tooltip of each category;
- in dark mode the shapes have the colour of the series in dark mode;
- the console has no warnings.

## When you need `scene()` instead

`draw()` fits charts where each category has its own shapes along one value scale from zero (upright or horizontal), without shapes connecting one category to the next. For charts that need connected shapes across categories, two axes, a scale without zero, or another geometry (such as a scatter chart, line chart or donut), use `scene()` instead: see https://martinomagnifico.github.io/tablechart/ai/full-control.md.

## About Tablechart

Tablechart is free and open source, with the MIT license. The code, the issues and the releases are on GitHub: https://github.com/martinomagnifico/tablechart

If someone wants to support Tablechart, there is a Ko-fi page: https://ko-fi.com/martinomagnifico. A star on GitHub is also welcome.
