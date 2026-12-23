# Tablechart: full control

For Tablechart {{version}}. This file is for an AI tool that writes a full scene chart type, with `scene()` instead of `draw()`.

**This part of the API can change in a minor version.** A type made with it fits the version above. If each category has its own shapes on one value scale from zero, `draw()` is the stable way: {{site}}ai/your-own-type.md

## When it is needed

`draw()` fits charts where each category has its own shapes along one value scale from zero (upright or horizontal), without shapes connecting across categories. A chart needs `scene(data, ask, layer)` when shapes connect from one category to the next (lines, areas), when it needs two axes (scatter), a scale without zero (candlestick), or another geometry (donut, pie). Unlike `draw()`, your `scene()` function returns every shape itself, including any scale, axes, gridlines and category names (by calling optional helpers in `Tablechart.kit`, or writing your own). Tablechart still handles transitions between scenes, colours, legend, tooltips, keyboard and print automatically. The built-in types all work this way.

## How it works

Tablechart calls `scene(data, ask, layer)` for every state of the chart, and gets back a `Scene`: every shape of the chart, with its place in pixels.

- `data` is the table as numbers: names, series, values by series and row, and formats.
- `ask` is the state: `ask.empty` at the start of a build, `ask.off` for series that are toggled off, `ask.waiting(series, row)` for a value that waits for its step, `ask.width` for the width.
- `layer` is an element of the chart, for measuring text with `kit.textWidth` and `kit.textHeight`.

Between two scenes, Tablechart moves each shape from its place in the first to its place in the second. A shape with the same `key` in both scenes moves. A shape in only one of them fades in or out.

## Rules

- **Keys.** Each shape has a `key` that is unique in the scene and stays the same in every state, such as `point|${series}|${row}`.
- **The start of a build.** With `ask.empty`, a shape has `opacity: 0` and the place it grows from, such as zero. It is the same shape, with the same key, as in the whole chart.
- **Colours.** A shape of a series has `source: { series, row }`. Tablechart sets `data-series` from it, and the CSS gives the colour. `style` stays `""` for colours. The class says what the shape is, such as `tablechart-point` or `tablechart-bar`, so the CSS variables for that part apply.
- **Text.** A number or a name is a `Text` shape. Its width comes from `kit.textWidth(text, layer, className)`, so it has room.
- **A value axis.** `kit.upright(data, ask, layer)` gives a `Frame`: the scale, `frame.at(value)` and the edges of the plot. `kit.rowsAndAxes(frame, data, ask, layer, { across: false, band, gutter: 0 })` gives the axis, gridlines, names and the shapes under them.
- **What the scene tells.** `plot` is the box of the shapes (for a legend inside the chart). `value` is the scale (for reference lines and the crosshair; set `atY` too on a two-axis chart such as scatter). `needs` is the room the chart needs (for charts side by side in a group).
- **Settings.** Next to `scene`, a type has `build` (`"rows"` or `"sweep"`), and can have the other settings of `ChartType` below.

## An example

Dots: a circle per value, on a value axis with the names under it. With a script tag, the kit is `Tablechart.kit`; with the package, `import { kit } from "@martinomagnifico/tablechart"`.

```js
const { upright, rowsAndAxes } = Tablechart.kit;

Tablechart.addType("dots", {
  build: "rows",
  scene: (data, ask, layer) => {
    const frame = upright(data, ask, layer);
    const band = (frame.right - frame.left) / Math.max(data.names.length, 1);
    const dots = data.values.flatMap((values, series) =>
      values.map((value, row) => {
        const hidden = value === null || ask.empty || ask.off.has(series) || !!ask.waiting?.(series, row);
        return {
          kind: "point",
          key: `point|${series}|${row}`,
          class: "tablechart-point",
          style: "",
          row,
          source: { series, row },
          opacity: hidden ? 0 : 1,
          x: frame.left + (row + 0.5) * band,
          y: frame.at(hidden ? 0 : value),
          shape: "circle",
          open: false,
          size: 8,
        };
      }),
    );
    const { axes, names, rowMarks } = rowsAndAxes(frame, data, ask, layer, { across: false, band, gutter: 0 });
    return {
      width: frame.width,
      height: frame.height,
      marks: [...axes.under, ...rowMarks, ...dots, ...axes.over, ...axes.texts, ...names],
      plot: { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom },
      needs: frame.needs,
      value: { atOf: frame.atOf, across: false, low: frame.low, cut: frame.cut },
    };
  },
});
```

The order of `marks` is the order on the screen: the first is at the back.

## The built-in types

The source of the built-in types shows every part in use:

- Candlestick, a shape per row with a scale for the prices: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/charts/candlestick.ts
- Scatter, two value axes and a place per row: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/charts/scatter.ts
- Donut and pie: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/charts/ring.ts
- How the additional types are added: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/additional-types.ts

## A chart type

{{types src/chart/types/registry.ts ChartType TypeOn}}

## The scene

{{types src/chart/scene.ts Base Box Run Point Segment Arc Text Place Mark Scene}}

## The data and the state

{{types src/chart/data.ts Data Ask}}

## The frame

{{types src/chart/frame.ts Frame}}

## The kit

The helpers on `Tablechart.kit`, and `kit` in the package.

{{kit}}
