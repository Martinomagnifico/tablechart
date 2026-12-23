# Tablechart: styling

For Tablechart 2.0.9. This file is for an AI tool that makes a style for Tablechart charts, such as one in the colours and fonts of a brand. The docs: https://martinomagnifico.github.io/tablechart/styling/index.html

## How styling works

A chart is HTML and SVG in the page. Its look comes from CSS variables that start with `--tablechart-`. Every variable is optional. They can be set on `:root` for all charts, on a class for some charts, or on one `figure`.

```css
:root {
  --tablechart-color-1: light-dark(#0b5cad, #7db7f0);
  --tablechart-color-2: light-dark(#b4552d, #f0a27d);
  --tablechart-color-3: light-dark(#4f7a3a, #9ccc85);
  --tablechart-font-size: 0.95em;
  --tablechart-bar-radius: 3px;
}
```

## Rules

- **Colours of the series.** The palette is `--tablechart-color-1`, `--tablechart-color-2` and so on, in the order of the series (and of the slices of a donut). Without a palette, a chart uses the text colour of the page. With `--tablechart-series-color-end`, the series go from the first colour to the end colour in even steps.
- **Light and dark mode.** A colour that does not work on both gets two values with `light-dark()`: the first for light mode, the second for dark mode. `light-dark()` needs `color-scheme` on the page, such as `color-scheme: light dark` on `:root`.
- **Contrast.** Tablechart adjusts colours for contrast (autocontrast): a number inside a bar gets black, white or another colour that can be read, a bar with too little contrast gets a border, and text over lines gets a halo (an outline in the background colour). So a style sets the palette and leaves the colour of numbers inside bars to Tablechart. `autocontrast: false` (or `data-chart-autocontrast="false"`) turns that off.
- **How contrast is measured.** WCAG 2 by default; `--tablechart-contrast-wcag: 3` measures with APCA. APCA is not yet a formal WCAG standard; if a site must comply with WCAG 2 (such as public services, banks or other sectors under the European Accessibility Act), keep the default.
- **Warnings.** The console warns about text with too little contrast. With the `debug` option, it also warns about series that look nearly the same. A palette is ready if the console has no warnings, in light and in dark mode.
- **Colours that are close.** If colours are close for some readers, patterns tell the series apart: `data-chart-patterns` on a figure, with `usePatterns()` or `tablechart-patterns.js`. See https://martinomagnifico.github.io/tablechart/features/patterns.html
- **Text.** The text of a chart is HTML, so it has the font of the page. `font-family` on a chart gives it another font. `--tablechart-font-size` sets all text; the other sizes are relative to it, in `em`.
- **The background.** Tablechart reads the colour behind the chart for contrast and halos. A chart on a coloured background needs no variable for that.

## A style that works

A style works if:

- each series can be told apart from the others and from the background, in light and dark mode;
- the console has no contrast warnings, and with `debug: true` no warnings about similar colours;
- the numbers inside bars can be read (Tablechart chooses their colour);
- the chart still looks right in a print preview.

## All variables

### Chart

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-color` | The text colour | The colour of text and shapes |
| `--tablechart-color-1` | None | The palette, for donut slices and several lines. The numbers go on: `--tablechart-color-2`, `--tablechart-color-3` and so on |
| `--tablechart-contrast-wcag` | `2` | How contrast is measured: `2` for the ratio of WCAG 2, `3` for APCA |
| `--tablechart-font-size` | `1em` | All text in a chart. The other sizes are relative to it |
| `--tablechart-height` | `none` | One height at every width, or in percent a share of the width. The aspect, the minimum and the maximum do not count |
| `--tablechart-line-height` | `1.25` | The line height of all text in a chart |
| `--tablechart-margin` | `0` | The space around a chart |
| `--tablechart-max-height` | `none` | The most height that the aspect gives, for a wide chart. Above it, a chart only gets wider |
| `--tablechart-min-height` | `200px`, or `35vw` on a window narrower than 572px | The least height that the aspect gives, for a narrow chart. A box with `data-chart-fit` can make a chart lower |
| `--tablechart-print-width` | `auto` | The width of a chart on paper, for Safari, such as `300px` or `80mm`. It only works outside `@media print` |
| `--tablechart-surface` | The measured background | The background colour, for lighter lines and slices. Only needed on an image or a gradient |
| `--tablechart-type` | None | Shows a column chart as a bar chart, or a bar chart as a column chart: `bar` or `column` |

### Title

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-caption-align` | `left` | The alignment of the title |
| `--tablechart-caption-gap` | `0.5em` | The space under the title |
| `--tablechart-summary-gap` | `0.75em` | The space above and under a summary that is shown |

### Names

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-name-color` | The text colour | The colour of the names |
| `--tablechart-name-gap` | `0.45em` | The space between the columns and the names under them |
| `--tablechart-name-max` | `40%` | The widest a name beside a bar may be, as a share of the chart’s width. A longer name wraps |
| `--tablechart-name-size` | `0.95em` | All names |
| `--tablechart-series-name-color` | The colour of its line, with at least 5:1 | The names next to the lines. If you want them in the text colour, set `currentColor` |

### Values

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-value-align` | `end`, `center` on a waterfall | Where a value inside its bar goes: `start`, `center` or `end` |
| `--tablechart-value-color` | The text colour | The values on the bars, outside the bars |
| `--tablechart-value-group-size` | `--tablechart-value-size` | The values of columns or bars side by side |
| `--tablechart-value-inside-weight` | `inherit` | The weight of the values inside the bars |
| `--tablechart-value-size` | 1.3 times the name size | The values on the bars |

### Bars and columns

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-bar-border` | None | `none` leaves out every border of a column, bar or slice, also your own |
| `--tablechart-bar-border-color` | None | A border in this colour on every column, bar and slice, whatever its contrast |
| `--tablechart-bar-border-width` | `1px` | How wide that border is |
| `--tablechart-bar-color` | The text colour | All bars and a single line |
| `--tablechart-bar-max` | `60px` | The widest a bar may be |
| `--tablechart-bar-radius` | `--tablechart-corner-radius` | How round the end of a column or bar is, in `px` or `em` |
| `--tablechart-corner-radius` | `0` | How round the corners of columns, bars and slices are, in `px` or `em` |
| `--tablechart-value-color-on-dark` | The measured background; the text colour on a dark background | The colour of a value inside a dark bar |
| `--tablechart-value-color-on-light` | The text colour; the measured background on a dark background | The colour of a value inside a light bar |
| `--tablechart-value-contrast` | `5`, or `60` with APCA | The contrast a value inside a bar needs, as in 5:1 or Lc 60. If its colour has less, the value gets to be black or white, to achieve better contrast. The number is in the units of the contrast method, so it needs to change if the method changes |
| `--tablechart-value-contrast-wcag2` | As `--tablechart-value-contrast` | The same, used only with WCAG 2, as a ratio (such as `7` for 7:1) |
| `--tablechart-value-contrast-apca` | As `--tablechart-value-contrast` | The same, used only with APCA, as an Lc value (such as `75`) |
| `--tablechart-value-on-dark` | `--tablechart-value-color-on-dark` | Alias of `--tablechart-value-color-on-dark` |
| `--tablechart-value-on-light` | `--tablechart-value-color-on-light` | Alias of `--tablechart-value-color-on-light` |
| `--tablechart-waterfall-radius` | `--tablechart-bar-radius` | How round the corners of a waterfall step off the baseline are, on every side, in `px` or `em`. If it is `0`, such a step has square corners |

### Patterns

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-pattern-opacity` | `0.2` | How strong a pattern is, from 0 to 1. About 0.5 gives the 3:1 of WCAG 1.4.11 |
| `--tablechart-pattern-size` | `10px` | The space between the lines or shapes of a pattern |
| `--tablechart-pattern-width` | `1px` | The width of a line of a pattern |

### Waterfall

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-connector-color` | The text colour | The line between two columns |
| `--tablechart-connector-dash` | `2 3` | The dash pattern of that line, in pixels |
| `--tablechart-connector-opacity` | `0.55` | The opacity of that line |
| `--tablechart-connector-width` | `1px` | The width of that line |
| `--tablechart-down-color` | The bar colour | Falling steps |
| `--tablechart-total-color` | The bar colour | Totals |
| `--tablechart-up-color` | The bar colour | Rising steps |

### Lines and areas

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-area-color` | The colour of its line | The fill under a line, in an area chart |
| `--tablechart-area-fade` | `0.05` | The opacity of that fill at the baseline. Stacked areas have no fade |
| `--tablechart-area-opacity` | `0.4`, `0.5` when stacked | The opacity of that fill at the top of the chart |
| `--tablechart-halo-width` | `2.5px` | The halo (an outline in the background colour) around a value of a line that touches a column, so they stand out from a column of a similar colour, and around a number that crosses a line. The line and its markers get 60% of it |
| `--tablechart-marker-color` | The colour of its line | The markers on a line |
| `--tablechart-series-cap` | `round` | The ends of a line, also in the legend, as `stroke-linecap` |
| `--tablechart-series-color` | The bar colour | Lines without a palette. Each next line gets lighter |
| `--tablechart-series-color-end` | None | An end colour: the lines or parts then go from the first colour to this one, in even steps |
| `--tablechart-series-color-start` | The bar colour | Another name for `--tablechart-series-color`, to go with the end colour. If both are set, `--tablechart-series-color` is used |
| `--tablechart-series-dash` | `6 4` | The pattern of a dashed line, in pixels |
| `--tablechart-series-dash-dot` | `6 4 0 4` | The pattern of a dash-dot line, in pixels |
| `--tablechart-series-dot` | `0 4` | The pattern of a dotted line, in pixels |
| `--tablechart-series-fade` | `30%` | How much lighter each next line is |
| `--tablechart-series-min` | `40%` | The lightest a line may be |
| `--tablechart-series-muted-share` | `45%` | How much of its colour a line keeps next to a highlighted line |
| `--tablechart-series-own-color` | From the palette or the series colour | The colour of one line, set on `[data-series="2"]` and so on |
| `--tablechart-series-width` | `2px` | The width of a line |

### Donut

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-centre-color` | The text colour | The central value of a donut |
| `--tablechart-centre-size` | `1.6em` | The size of that value |
| `--tablechart-circle-angle` | `360deg` | How far round the ring of a donut or pie goes, centred on the top. `180deg` is a half ring |
| `--tablechart-circle-size` | `0.8` | The most share of its room that the circle of a pie or donut takes. Numbers outside the ring can make it smaller. `1` is all of the room |
| `--tablechart-leader-color` | The text colour | The line from a slice to its value |
| `--tablechart-leader-opacity` | `0.45` | The opacity of that line |
| `--tablechart-leader-width` | `1px` | The width of that line |
| `--tablechart-slice-color` | The text colour | Slices without a palette. Each next slice gets lighter |
| `--tablechart-slice-color-end` | None | An end colour: the slices then go from the slice colour to this one, in even steps |
| `--tablechart-slice-color-start` | The text colour | Another name for `--tablechart-slice-color`, to go with the end colour. If both are set, `--tablechart-slice-color` is used |
| `--tablechart-slice-fade` | `15%` | How much lighter each next slice is |
| `--tablechart-slice-gap` | `4` | The gap between slices. It grows with the ring |
| `--tablechart-slice-min` | `20%` | The lightest a slice may be |
| `--tablechart-slice-radius` | `--tablechart-corner-radius` | How round the corners of a slice are, in `px` or `em` |
| `--tablechart-slice-radius-end` | `--tablechart-slice-radius-start` | How round the corners are where a slice ends |
| `--tablechart-slice-radius-start` | `--tablechart-slice-radius` | How round the corners are where a slice starts |
| `--tablechart-track-color` | The first slice colour at 10% | The rest of the ring, with `data-chart-scale` |
| `--tablechart-stack-gap` | `1px` | The gap between the parts of a stacked column or bar, in the background colour |

### Legend

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-legend-border` | `none` | The border of the legend |
| `--tablechart-legend-focus-color` | The text colour | The focus ring of a name in a legend with toggles |
| `--tablechart-legend-focus-offset` | `2px` | The space between that focus ring and the name |
| `--tablechart-legend-focus-width` | `2px` | How wide that focus ring is |
| `--tablechart-legend-gap` | `0.6em` | The space between the legend and the chart, under it or at the top |
| `--tablechart-legend-inset` | `8px` | The space between a legend inside the chart and the edges of the chart, kept free of gridlines around the legend |
| `--tablechart-legend-key-size` | `0.7em`, or `1em` with patterns | The square before each name in the legend of columns, bars, areas, donuts and pies |
| `--tablechart-legend-off-opacity` | `0.3` | The sample of a series that is turned off in a legend with toggles |
| `--tablechart-legend-padding` | `0`, or `0.4em 0.6em` inside the chart | The padding of the legend |
| `--tablechart-legend-pattern-opacity` | `0.5` | How strong the shape of a pattern in a square of the legend is |
| `--tablechart-legend-radius` | `0` | The corners of the legend |
| `--tablechart-legend-size-gap` | `1em` | The extra space before the size of a bubble in the legend of a scatter chart, after the groups |
| `--tablechart-legend-surface` | `none` | The background of the legend |

### Annotations

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-annotation-cap` | `butt`, `round` for a dotted or dash-dot reference line | The ends of annotation lines and their dashes, as `stroke-linecap` |
| `--tablechart-annotation-color` | The text colour | Annotation lines, arrowheads and labels |
| `--tablechart-annotation-width` | `1.25px` | The width of annotation lines |
| `--tablechart-label-border-width` | `1px` | The border of the label of an annotation |
| `--tablechart-label-color` | The annotation colour, or with a background, the colour with enough contrast | The text of the label of an annotation |
| `--tablechart-label-padding` | `0.4em 0.8em` | The padding of the label of an annotation |
| `--tablechart-label-radius` | `0.4em` | The corners of the label of an annotation. `50%` makes it an ellipse. |
| `--tablechart-label-surface` | `none` | The background of the label of an annotation |
| `--tablechart-quadrant-color` | The annotation colour | The lines of a quadrant |
| `--tablechart-quadrant-dash` | `6 4` | The dashes of the lines of a quadrant, as `stroke-dasharray`. `none` makes them solid. |
| `--tablechart-quadrant-name-color` | The text colour, lighter | The names in the corners of a quadrant |
| `--tablechart-quadrant-name-size` | `0.85em` | The size of those names |
| `--tablechart-quadrant-name-weight` | `600` | The weight of those names |
| `--tablechart-quadrant-opacity` | `0.7` | How strong the lines of a quadrant are |
| `--tablechart-quadrant-width` | `1.5px` | The width of the lines of a quadrant |
| `--tablechart-reference-label-border-width` | `--tablechart-label-border-width` | The border of the label of a reference line |
| `--tablechart-reference-label-color` | `--tablechart-label-color` | The text of the label of a reference line |
| `--tablechart-reference-label-padding` | `--tablechart-label-padding` | The padding of the label of a reference line |
| `--tablechart-reference-label-radius` | `--tablechart-label-radius` | The corners of the label of a reference line |
| `--tablechart-reference-label-surface` | `--tablechart-label-surface` | The background of the label of a reference line |

### Baseline and scale breaks

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-baseline-cap` | `butt` | The ends of the baseline, as `stroke-linecap` |
| `--tablechart-baseline-color` | The text colour | The baseline |
| `--tablechart-baseline-opacity` | `0.5` | The opacity of the baseline |
| `--tablechart-baseline-width` | `1px` | The width of the baseline |
| `--tablechart-break-cap` | `round` | The ends of those lines, as `stroke-linecap` |
| `--tablechart-break-color` | The text colour | The lines of a break in the scale |
| `--tablechart-break-gap` | 1.3% of the chart width | The empty space between the two lines of a break |
| `--tablechart-break-opacity` | `1` | The opacity of those lines |
| `--tablechart-break-width` | `1px` | The width of those lines |

### Axes and gridlines

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-axis-cap` | `butt` | The ends of the lines of the axes, as `stroke-linecap` |
| `--tablechart-axis-color` | The text colour, at 55% | The lines of the axes |
| `--tablechart-axis-size` | The name size | The numbers and titles along the axes |
| `--tablechart-axis-text-color` | The text colour | The colour of the numbers and titles along the axes |
| `--tablechart-axis-width` | `1px` | The width of the lines of the axes |
| `--tablechart-grid-cap` | `butt` | The ends of the gridlines and their dashes, as `stroke-linecap` |
| `--tablechart-grid-color` | The text colour | The gridlines, with `data-chart-grid`. For another colour in dark mode, it can be a `light-dark()` colour |
| `--tablechart-grid-opacity` | From the two below | The opacity of the gridlines, on every background |
| `--tablechart-grid-opacity-on-dark` | `0.2` | The opacity of the gridlines on a dark background. It is higher than on a light background, so the gridlines look about as strong |
| `--tablechart-grid-opacity-on-light` | `0.12` | The opacity of the gridlines on a light background |
| `--tablechart-grid-width` | `1px` | The width of the gridlines |
| `--tablechart-polar-fill` | The `barfill` option | The share of its angle that the wedges of a category fill on a column chart with `data-chart-polar`. `1` leaves no gap, and the wedges are filled as an area |
| `--tablechart-polar-grid` | Polygons on a line or area chart, circles on a column chart | The shape of the rings of a chart with `data-chart-polar`: `circle` or `polygon` |
| `--tablechart-tick-cap` | As the gridlines | The ends of those ticks, as `stroke-linecap` |
| `--tablechart-tick-color` | The gridline colour, at `--tablechart-tick-opacity` | The colour of the ticks above the names under a line or area chart |
| `--tablechart-tick-length` | From the baseline to the names | The length of those ticks |
| `--tablechart-tick-opacity` | `0.22` | How strong those ticks are, if `--tablechart-tick-color` is not set |
| `--tablechart-tick-width` | As the gridlines | The width of those ticks |

### Scatter

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-animation-marker-ease` | The easing of the chart | How a marker grows as the chart builds, such as an elastic `linear()` curve |
| `--tablechart-bubble-max` | `24px` | How wide the largest bubble is |
| `--tablechart-bubble-min` | `6px` | How wide the smallest bubble is, so a small value stays visible |
| `--tablechart-marker-gap` | `2px` | The halo (an outline in the background colour) around a marker, so it stands apart from the lines and markers under it |
| `--tablechart-marker-size` | `10px` | How wide a marker is, on a chart without a column for the size |

### Candlestick

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-candle-down-color` | `--tablechart-down-color` | The colour of a falling candle |
| `--tablechart-candle-line-width` | `1px` | How thick the wicks and the outlines of the bodies are |
| `--tablechart-candle-up-color` | `--tablechart-up-color` | The colour of a rising candle |
| `--tablechart-candle-up-fill` | The background | The inside of a rising body, hollow by default |
| `--tablechart-crop-color` | The text colour | The colour of that line |
| `--tablechart-crop-size` | `0.85em` | The size of the line under a chart whose first rows are cropped |

### Tooltip

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-plot-focus-color` | As the legend focus ring | The focus ring of a chart whose rows you can go through with the keyboard |
| `--tablechart-plot-focus-offset` | As the legend focus ring | The space between that focus ring and the chart |
| `--tablechart-plot-focus-width` | As the legend focus ring | How wide that focus ring is |
| `--tablechart-tooltip-border` | A thin line in the text colour | The border of the tooltip |
| `--tablechart-tooltip-color` | The text colour of the chart | The text colour of the tooltip |
| `--tablechart-tooltip-padding` | `0.45em 0.7em` | The space inside the tooltip |
| `--tablechart-tooltip-radius` | `0.4em` | The corners of the tooltip |
| `--tablechart-tooltip-shadow` | A shadow, so it stands out | The shadow under the tooltip |
| `--tablechart-tooltip-surface` | White; in dark mode the background of the chart | The background of the tooltip |

### Crosshair

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-crosshair-border` | `1px` in the background colour | The border of the values and the name of the row |
| `--tablechart-crosshair-color` | The text colour, half see-through | The lines of the crosshair |
| `--tablechart-crosshair-name-color` | The background colour | The text of the name of the row |
| `--tablechart-crosshair-name-surface` | The text colour | The background of the name of the row |
| `--tablechart-crosshair-padding` | `0.1em 0.25em` | The space inside the values and the name of the row |
| `--tablechart-crosshair-radius` | `0.25em` | The corners of the values and the name of the row |
| `--tablechart-crosshair-size` | The size of the numbers of the axis, and of the names | The size of the values and the name of the row |
| `--tablechart-crosshair-width` | `1px` | How thick those lines are |

### Previous and Next buttons

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-control-border` | A line in the text colour at 30% | The border of the buttons |
| `--tablechart-control-gap` | `0.75em` | The space above the buttons |
| `--tablechart-control-justify` | `space-between` | Where the buttons are |
| `--tablechart-control-padding` | `0.3em 0.7em` | The padding of the buttons |
| `--tablechart-control-radius` | `0.4em` | The corners of the buttons |
| `--tablechart-control-surface` | `none` | The background of the buttons |

### Chart menu

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-menu-border` | A line in the text colour at 20% | The border of the menu button and dropdown |
| `--tablechart-menu-hover` | The first series colour at 8% | The hover background of a menu item |
| `--tablechart-menu-radius` | `0.4em` | The corners of the menu button and dropdown |
| `--tablechart-menu-surface` | White; in dark mode the background of the chart | The background of the menu dropdown |
| `--tablechart-menu-table-max-height` | `18rem` | The maximum height of a data table opened from the menu before it scrolls |

### Animation

| Variable | Default | Sets |
| --- | --- | --- |
| `--tablechart-animation-ease` | `ease-in-out` | The easing of bars, donuts, and lines and areas that grow |
| `--tablechart-animation-element-duration` | `0.4s` | How long one bar, column, marker or donut slice takes |
| `--tablechart-animation-max` | `2s` | The longest a chart may take to build |
| `--tablechart-animation-min` | `0.5s` | The shortest a chart takes to build |
| `--tablechart-animation-sequence-delay` | `0.3s` | The time between the starts of two charts in an element with `data-chart-sequence`, or a number: a share of the build time of the chart before (`1` is once it has finished) |
| `--tablechart-animation-sequence-duration` | `0.4s` | How long a chart in a sequence takes to fade in |
| `--tablechart-animation-sequence-translate` | `none` | The place a chart in a sequence slides in from, like `0 2rem` |
| `--tablechart-animation-speed` | `1` | Faster or slower than the defaults of each chart type, as a factor, such as `1.25` |
| `--tablechart-animation-stagger` | `0.25` | When the next element starts, as a share of the element time |
| `--tablechart-animation-waterfall-factor` | `2.4` | How many times the stagger a waterfall has, so it builds column by column |

## About Tablechart

Tablechart is free and open source, with the MIT license. The code, the issues and the releases are on GitHub: https://github.com/martinomagnifico/tablechart

If someone wants to support Tablechart, there is a Ko-fi page: https://ko-fi.com/martinomagnifico. A star on GitHub is also welcome.
