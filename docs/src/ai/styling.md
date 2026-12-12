# Tablechart: styling

For Tablechart {{version}}. This file is for an AI tool that makes a style for Tablechart charts, such as one in the colours and fonts of a brand. The docs: {{site}}styling/index.html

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
- **Colours that are close.** If colours are close for some readers, patterns tell the series apart: `data-chart-patterns` on a figure, with `usePatterns()` or `tablechart-patterns.js`. See {{site}}features/patterns.html
- **Text.** The text of a chart is HTML, so it has the font of the page. `font-family` on a chart gives it another font. `--tablechart-font-size` sets all text; the other sizes are relative to it, in `em`.
- **The background.** Tablechart reads the colour behind the chart for contrast and halos. A chart on a coloured background needs no variable for that.

## A style that works

A style works if:

- each series can be told apart from the others and from the background, in light and dark mode;
- the console has no contrast warnings, and with `debug: true` no warnings about similar colours;
- the numbers inside bars can be read (Tablechart chooses their colour);
- the chart still looks right in a print preview.

## All variables

{{variables}}
