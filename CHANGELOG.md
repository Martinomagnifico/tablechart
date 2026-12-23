# Changelog


## [2.0.9] - 2026-12-23

### Added
- `data-chart-polar` and the `polar` option show a column, line or area chart in a circle, as a radar, rose or wind rose chart.
- `data-chart-tooltip="point"` shows only the value under the pointer.
- `--tablechart-polar-fill` sets the share of its angle that a wedge fills. With `1`, a rose has no gaps, and its wedges are filled as an area.
- `--tablechart-grid-opacity-on-light` and `--tablechart-grid-opacity-on-dark`.
- `--tablechart-circle-size` sets the most share of its room that the circle of a pie or donut takes.
- `data-chart-scale` on a donut or pie sets the whole of the ring; the rest is a track in `--tablechart-track-color`.
- `--tablechart-circle-angle` makes a half ring or a gauge.
- `--tablechart-slice-radius-start` and `--tablechart-slice-radius-end` round only one end of a slice.
- `replay` in `data-chart-menu` or `menu` adds "Build again" to the chart menu. As the only action, it is a reload button.
- The texts of the chart menu have translation keys, such as `tablechart-menu-csv`, and are in the page before the menu opens, so translators find them.
- `-wcag2` and `-apca` versions of `--tablechart-value-contrast` set a goal for one contrast method, so a switch keeps the right one.

### Changed
- Gridlines are stronger: 0.12 on a light background and 0.2 on a dark one (0.09 before).
- A pie, or a donut without numbers outside, takes at most 0.8 of its room, so pies and donuts are the same size.
- A step forward on a donut or pie moves as a step back, so the numbers and their lines come with their slices.
- A donut or pie with one value gets no hidden total row, as it would only repeat the value.
- On a window narrower than 572px, the least height of a chart is 35vw (200px before).
- A diverging chart keeps room after its bars only if the sums of its sides show, so its bars are wider.
- The pointer moves through a tooltip without anything to click in it, so the part under it gets the tooltip.

### Fixed
- A chart in a `data-chart-sequence` and a legend fade in smoothly in Safari. During a scroll, a fade could stay faint and then jump to full.
- A chart no longer shakes while the window gets narrower. Between renders, its drawing got smaller for a frame.


## [2.0.8] - 2026-12-20

### Fixed
- A number on a pattern can be read in a chart without a colour of its own. Its halo had the colour of the number.
- The SVG export of a chart in a CSS grid has its legend in the right place in Safari.


## [2.0.7] - 2026-12-20

### Added
- `data-chart-src` reads CSV and TSV files. A transform gets the lines as lists, and can give them back.
- A DataFrame of pandas or polars in a figure makes a chart. An index that only numbers the rows is left out.

### Fixed
- A table inside another element in the figure makes a chart.
- Numbers such as `1.2e-5` and `.5` are read in full.


## [2.0.6] - 2026-12-18

### Changed
- A diverging now gets no totals by default. With `data-chart-values="total"` or `"all"`, each side has its own sum at its end instead of the net share, as survey charts usually show it.


## [2.0.5] - 2026-12-16

### Added
- `--tablechart-waterfall-radius`: the corners of a waterfall step off the baseline.

### Changed
- A waterfall step off the baseline is round on every side.
- A waterfall connector grows from its column once that column is done, and reaches its straight side.
- Docs: syntax highlighting with Shiki.

### Fixed
- The border of a rounded column or bar is no longer thicker in its corners.
- Dashed and dotted gridlines of a scatter chart cross at a gap.
- Docs: line ranges and long lines in code blocks, caption margins, and the animation playground.


## [2.0.4] - 2026-12-14

### Added
- `--tablechart-value-color-on-dark` and `--tablechart-value-color-on-light` as clearer names for `--tablechart-value-on-dark` and `--tablechart-value-on-light` (the old names stay supported as aliases).

### Changed
- Pattern lines and shapes use a lighter or darker OKLab shade of the hue of each shape instead of translucent white or black, so patterns keep the colour of their series rather than turning grey.
- Pattern tiles and exported SVGs round numbers to two decimal places (and snap the exported SVG `viewBox` and dimensions to whole pixels), removing long floating-point dimensions and sub-pixel screen-snapping noise.
- Donut and pie charts size their radius to the actual room their outside labels need at their angles, filling compact cards cleanly while keeping the ring centred with full legend spacing below it.
- Bar and diverging charts with `data-chart-fit` now squeeze to fit at full width: tightening bar gaps first, then thinning bars down to 4px, then scaling or omitting values and category names before overflowing.
- Default `--tablechart-baseline-opacity` increased from `0.45` to `0.5`.

### Fixed
- Diverging charts without a neutral answer (or with the neutral answer toggled off) no longer add a stack gap on the zero baseline next to the zero line.
- Donut and pie slices transitioning to a full circle no longer flicker at the end of the transition (arcs over 180° split through their midpoint so nearly closed endpoints cannot collapse, and a full ring draws without an internal seam).


## [2.0.3] - 2026-12-13

### Added
- `--tablechart-print-width`: the width of a chart on paper, so Safari prints the same chart from a phone and a desktop.


## [2.0.2] - 2026-12-12

### Fixed
- The highest column keeps its number with a larger `--tablechart-value-size`. The room above the columns did not count the size of the numbers.


## [2.0.1] - 2026-12-12

### Fixed
- Reference lines on scatter charts now render for both X and Y (data-axis="y"), with mean and median computed on the chosen axis.
- Scale break lines fade in smoothly as each bar or column crosses the break, and --tablechart-break-opacity applies without snapping at the end of the fade.
- [data-chart-fit="fill"] uses box-sizing: border-box so padding does not overflow the figure.
- Merged tooltips on large scatter charts, table header reading, and keyboard navigation in the chart menu.
- Docs updates: rewritten Your own type guide with approach chooser, sidebar theme and WCAG/APCA toggles, WCAG 2 compliance note for APCA, and updated AI files.


## [2.0.0] - 2026-12-11

### Added
- `legendPlace` and `data-chart-legend-place` put the legend at the top, or inside the chart in a free corner.
- `data-chart-fit` on a figure with a height: the chart gets smaller with its shape, as a photo, to fit in it. With `fill`, it gets the height of the figure.
- `data-chart-group` also lines up the baselines of charts with a legend under one of them.
- Patterns, to tell series apart without colour alone.
- Diverging chart, an additional type.
- Colours by group on bar and column charts, with `data-group`.
- Your own chart types, with `addType()` and the shapes of each row. The docs have a page that starts from a table of two rows.
- `data-chart-sequence` on an element around charts: they come in and build one after the other.
- `--tablechart-animation-sequence-delay` can be a number: a share of the build time of the chart before, so `1` starts each chart once the one before it has finished.
- `watch: false` with `show()` and `hide()` on a chart, for a script that decides when it builds.
- A parent with `data-entrance`, the entrance signal of Appearance for Reveal.js: the chart builds when the parent is `shown`.
- `data-entrance-at` on an element that animates in: the moment the charts inside it build. It replaces `data-chart-entrance` on a figure.
- `data-chart-highlight` on a figure: the series that stand out, by name, number or a JSON list. The same table can have another highlight on another page.
- `namesEntrance` and `data-chart-names-entrance`: with `in-sequence`, each name comes in with its row.
- Keyboard use: a chart with a tooltip or crosshair is in the tab order, and the arrow keys show the values of each category. `keyslabel` sets its name for screen readers.

### Some more additions:
- Legend toggles on donuts and pies: a click on a slice name turns that slice off and on.
- `{total}` in the total row of a donut or pie: the sum of the slices that are on.
- On a bar chart, a label of a reference line that moves away from its line gets a connector to it.
- A warning for series that look nearly the same (with debug only).
- `autocontrast` and `data-chart-autocontrast`, to turn off contrast adjustments, all or by part.
- `--tablechart-bar-border-color`: a border in your own colour, also without autocontrast.
- `checks` and `data-chart-checks`, to turn off the console warnings, all or by part.
- `touchdrag` and `data-chart-touchdrag`: a sideways drag on a touch screen stays with the chart.
- `--tablechart-series-name-color`, for the names next to the lines.
- Legend toggles on scatter charts, to turn a group off and on.
- `--tablechart-legend-size-gap`, the space before the size of a bubble in a scatter legend.
- `{value}` in the label of a reference line, for the value of the line.
- `data-chart-values` on stacked charts, to show only the values in the parts or only the totals. By default, a value is no longer shown twice.
- `stepIndexes` on a chart that steps: the `data-fragment-index` of each step, so a presentation can make a step for each.
- `--tablechart-height` in percent: a share of the width, without the minimum and the maximum height.
- `animate: "changes"` and `data-chart-animate="changes"`, to show a chart whole from the start while still animating toggles, highlights and value changes.
- `@martinomagnifico/tablechart/svg`, with `toSvg()` and `downloadSvg()` to export a chart as a standalone vector SVG.
- `menu`, `data-chart-menu` and `useSvg()`, for a top-right options menu with a data table toggle, CSV export and (when `tablechart/svg` is registered) SVG downloads.
- `useSummary()` and lowercase `summary` export (alongside `Summary`), matching `usePatterns()` and `useSvg()`.
- Documentation changes: a more logical structure.
- Files for AI tools in the docs: `llms.txt`, and Markdown files for making a chart, for your own type, for full control and for styling.

### Changed
- An open marker is filled with the colour behind the chart, instead of a hole in the lines and areas under it. It builds and moves more smoothly.
- `--tablechart-bar-edge` and `--tablechart-bar-edge-width` are now `--tablechart-bar-border` and `--tablechart-bar-border-width`.
- `--tablechart-point-color` is now `--tablechart-marker-color`.
- `--tablechart-marker-ease` and `--tablechart-annotation-duration` now start with `--tablechart-animation-`, and `--tablechart-waterfall-stagger-factor` is `--tablechart-animation-waterfall-factor`.
- The contrast warning for a bar with a border checks the border.
- The tooltip has a stronger shadow in dark mode.
- On a scroll, the tooltip fades out with its row.
- On a touch screen, the tooltip and crosshair open and close when the finger lifts, so a scroll does not open them.
- The value boxes of the crosshair get enough contrast.
- Names next to a line get 5:1 contrast, like numbers inside bars.
- A border grows with a chart that is scaled up, such as on a slide, also when the chart is rendered at that scale.
- Over a bar or column on which it has too little contrast, the line of a reference or a note gets the background colour.
- The label of a reference line looks like the other annotation labels, and `--tablechart-reference-label-*` changes only those labels.
- `--tablechart-badge-*` is now `--tablechart-label-*`, and the docs call the text box of an annotation the label.
- The text of an annotation label with a background gets the colour with enough contrast, and `--tablechart-label-color` sets it.
- If two reference lines are at the same place, only the first shows, and its label leaves out its text in brackets.
- The room a chart keeps before it is rendered includes a line for its legend, so the page moves less when the chart appears.
- With legend toggles, the name of the last series that is on cannot be clicked or focused, because it cannot be turned off.
- `refresh()` animates when values in the table change, and stays instant when only text changes.
- In print and PDF, `table: "auto"` prints every short table (up to `tablelimit`), and `summary: "auto"` prints whenever the table is not printed.
- Straight lines and areas with more than 64 values leave out the ones within a quarter pixel, for smaller SVGs and PDFs.
- Dashed lines use flat ends in print, so PDFs from Chrome stay small.

### Removed
- `@martinomagnifico/tablechart/core`, the building blocks. A script that decides when a chart builds now uses `watch: false` with `show()` and `hide()`.

### Fixed
- In a scaled element, such as a slide in fullscreen, the line of a reference goes on to its label. The labels were measured with the scale, so the line stopped short of them.
- The numbers around a donut or pie are all at the same distance from the ring. Numbers at the top and bottom were further out, and wide numbers on a diagonal nearly touched it.
- On a legend toggle, markers and their numbers move in step with their lines and areas, also after a quick second click. Lines and areas first made a small step back.
- On a bar chart with several series, a reference line stays vertical after a legend toggle. It went across the chart.
- On a stacked chart, a mean or median line counts the totals of the parts that are on.
- The scale reaches a reference line at a set value, such as a target, so the line stays in the chart.
- An area of a stack collapses onto the area under it on a toggle, and grows from it when it comes back. The areas never show a gap or an overlap while they move, also after quick clicks.
- A mean or median line on a chart with several series counts the first series that is on, also when the first series is off.
- The gap in a reference line for a number that fades out on a toggle closes as the number fades.
- A long hidden table no longer makes the page or a slide higher. It runs up from the bottom of the chart, so a Reveal slide with a long table is centred again.
- The label of a horizontal reference line stays clear of other labels, also on a low chart. Without room, it went on top of the first label.
- The gaps between the slices of a donut or pie grow with the ring, not with the width of the chart.
- The last slice of a donut that sweeps slows down evenly, without a jump at the end.
- A marker that goes on a toggle shrinks where it was, also when the chart gets another scale or width.
- A number that goes on a toggle keeps its size while it fades, also when the numbers that stay get larger.
- Borders follow the colours a chart is shown with, such as on a slide after a dark one that changed them.
- Parts with a border line up again when a chart is scaled after it is rendered, such as a slide in fullscreen.
- The label of a reference line moves with its line after a legend toggle.
- The contrast warning no longer mentions text that is hidden with CSS. Nobody sees that text, so its contrast does not matter.
- Enter or Space on a legend toggle now works.
- A chart keeps its height when a legend toggle turns a series off or on.
- On a bar chart, the label of a reference line goes above the first bar. On the bars, a label taller than a bar cut that bar in two.
- On a bar chart, the labels of reference lines are boxes in the colour of the line, in one row above the bars, and move apart if they would touch. A label on a bar cut a hole in it, which disappeared and came back with each legend toggle.
- A legend toggle in Safari moves at full speed. The holes under labels now wait until the shapes have moved, as in the build.
- Numbers inside bars get their colour again when the chart is shown. If the bar colours changed after the chart was built, the numbers could get the same colour as their bars.
- Summary sentences merge adjacent text nodes, so a screen reader in a tagged PDF reads each sentence in one go.


## [1.5.3] - 2026-11-18

### Changed
- APCA comes from apca-w3, the reference code.
- With APCA, the console shows Lc as a negative number for light text on dark, as APCA asks.
- With APCA, large text is 36px, or 24px bold, as in its Bronze simple mode.

### Fixed
- A line that arrives on a step reaches each value when its marker appears, as in the build.
- A step back fades out what goes all at once, instead of in reverse.
- Fast clicks on Previous and Next no longer select the chart.
- Resizing a chart with steps no longer shows the shapes of later steps for a moment.


## [1.5.2] - 2026-11-18

### Fixed
- A legend toggle/button click no longer shifts the chart.


## [1.5.1] - 2026-11-18

### Changed
- `--tablechart-value-inside-weight` sets a weight, but no longer defaults to semibold.

## [1.5.0] - 2026-11-18

### Added
- `data-axis="right"` on a column header: a second value axis, for values with another unit.
- `data-chart-legend="toggle"` and `legend: "toggle"`: a legend whose names turn their series off and on.
- `data-chart-transform` and the `transforms` option: a function that turns JSON in another structure into rows.
- A message in the figure if the data of `data-chart-src` cannot load, instead of a chart from incomplete data. `loaderror` sets its text.
- A column, bar or slice with less than 3:1 contrast with the background gets an edge with enough, as WCAG 1.4.11 asks.

### Changed
- A line over columns and its markers get an edge in the background colour, `--tablechart-halo-width`.
- A number of that line gets the edge where it touches a column or the line. Fully inside a column, it gets the colour of the column numbers.
- If the line covers a number inside a column, that number moves to the foot of the column.
- Numbers inside bars are semibold, `--tablechart-value-inside-weight`.
- The legend of a donut or pie has squares instead of dots, as the other legends have.
- In dark mode, the tooltip has the background of the chart, which the contrast of the series colours is checked against.

### Removed
- `--tablechart-bar-value-color`, `-piece-`, `-up-`, `-down-` and `-total-value-color`, as announced. `--tablechart-value-on-dark` and `--tablechart-value-on-light` replace them.

### Fixed
- A number no longer cuts a hole in a column or a line.
- Numbers of grouped columns and bars are no longer smaller than needed.
- A number inside a narrow column no longer touches its end.

## [1.4.3] - 2026-11-17

### Fixed
- The names under a line chart with a value axis line up with the markers again when the names of the lines are at their ends.
- A pie with many slices no longer shows part of its last slice as a wedge at the top.
- A drag over a chart on a phone, for the tooltip or the crosshair, no longer selects the table and the text around the chart.
- The totals of a stacked chart with many rows no longer overlap: only the largest totals that are clear of the others are shown.

## [1.4.2] - 2026-11-15

### Changed
- A second tap on the same place closes the tooltip or the crosshair.


## [1.4.1] - 2026-11-14

### Added
- `croptext` and `data-chart-croptext`, the line under a candlestick chart that has to crop its first rows to keep each candle 4 pixels wide.

### Changed
- A short name over rows that is cut off at the start or end of a chart is not shown if it has less than half the rows of the longest one.


## [1.4.0] - 2026-11-13

### Added

- `groups` in a summary, a short table of the rows in groups, each with its lowest, average and highest value.
- `{rank}` and `{rank.low}` for each outlier and note in a summary, and `{values}`, the number of values.
- Summary settings per chart, with `data-summary-` and the name, or as JSON in `data-summary-options` on the figure or a parent.
- `tooltip: "crosshair"` and `data-chart-tooltip="crosshair"`, lines through the row and the nearest marker of a line or area chart, with its values at the side.
- Rows next to each other with the same short name show it once under the chart, from the first of them, such as a year over its months.
- `pie`, a donut without a hole. A pie, really. 
- `candlestick`, an additional type with the open, high, low and close of each row.
- `axis: "right"` and `data-chart-axis="right"`, the value axis on the right of a column, line, area or waterfall chart.

### Changed

- A line chart with a scale that starts above zero starts at its scale.
- The value axis of a line chart reaches the line under the chart.
- A line chart without numbers keeps no room for them above and below its lines.
- A chart keeps room for the top number of its value axis.
- A legend comes in with the first shapes.
- `Summary.fill(figure)` uses the settings of `Summary.init()`.
- A table inside a summary is not read as the data of the chart.
- On a crowded column or bar chart, the numbers of the largest values stay, where they are clear of the other columns.
- On a crowded line or area chart, the last number of each line goes next to its name.
- A number that does not fit next to its marker is left out, not placed a line further away.


## [1.3.0] - 2026-11-10

### Added

- `data-series="total"` in a summary, for the totals of the rows, such as the stacks of a stacked chart.
- `{highest.share}`, `{lowest.share}` and `{total}` in a summary.
- `chart.replay()`, builds a chart again with its animation.
- `chart.reset()`, takes a chart back to its start, to build when it scrolls into view.
- `data-chart-group-scale`, one scale for the charts of a group, so the same value is the same height.
- `data-chart-group`, so the baselines of charts side by side line up when their names take a different number of lines.
- `--tablechart-max-height` and `--tablechart-height`, so a chart stops getting higher on a wide screen.
- `data-tablechart-ready` and `data-summary-ready` on `html`, with the events `tablechart:ready` and `tablechart:summary-ready`, for scripts that print the page to PDF.

### Changed

- A chart that builds once stops watching the scroll.

### Fixed

- Brackets and numbers keep clear of each other in print to PDF flows..
- A chart keeps the room of its `data-chart-aspect` until it is rendered.
- In a tagged PDF, the summary and the table are outside the figure of the chart, so a screen reader reads them.



## [1.2.6] - 2026-11-08

### Added
- `--tablechart-corner-radius`, rounded corners on columns, bars and donut slices.


## [1.2.5] - 2026-11-08

### Added
- `--tablechart-bar-radius` and `--tablechart-slice-radius`, for one of them only.
- `--tablechart-area-fade`, the opacity of an area at the baseline.

### Changed

- Areas fade towards the baseline. Stacked areas stay flat.

### Fixed

- A number on a stacked area no longer covers a marker.

## [1.2.4] - 2026-11-05

### Added

- `lines` and `data-chart-lines`, the order of the markers and dashes of lines.
- `data-line="dash-dot"`, a third line style.
- `marker: "none"` and `data-marker="none"`, a line without markers.

### Changed

- 24 different lines before they repeat.
- With a chosen set such as `data-chart-values="last"`, the last number of a line goes next to its name.

### Fixed

- Columns and bars side by side follow `data-chart-labels="inside"`.
- Minimum build time for a line with few values.
- Contrast of names next to lines.
- Names at the ends of lines keep clear of the last numbers.
- The contrast check also measures text on the background.
- A chart measures its background again after a theme switch.
- Filled and open markers have the same outer size.
- Markers in the legend and the tooltip have the same size and shape as on the chart.
- The legend and the tooltip show `--tablechart-point-color`.
- A value of a chosen set that finds a place is shown.
- A value moved away from its marker gets no other line in between.

## [1.2.3] - 2026-10-31

### Added

- `checkContrast` and `checkTextContrast` in `@martinomagnifico/tablechart/core`. A script that builds its own charts, can check their contrast too.
- `--tablechart-value-on-dark` and `--tablechart-value-on-light`, the two colours a number inside a bar chooses from, such as ivory and navy. If neither has enough contrast with the bar, the number gets to be black or white.
- `--tablechart-value-contrast`, the contrast a number inside a bar needs: 5:1 by default, a little more than the 4.5:1 that WCAG asks, so it is easier to read.
- `--tablechart-contrast-wcag: 3` measures contrast with APCA, for the number colours and the warnings alike. It follows what people see more closely than WCAG 2, which stays the default.
- `--tablechart-marker-ease`, the easing with which a scatter marker grows. With a `linear()` curve, markers can bounce in.

### Changed

- Tablechart measures the background behind a chart, such as a card or a slide, so `--tablechart-surface` is only needed on an image or a gradient. Before, a chart in a card needed it by hand.
- The contrast check runs for every chart, not only with `debug`. A printed page or a PDF has the same colours as the screen.

### Deprecated

- `--tablechart-bar-value-color`, `-piece-`, `-up-`, `-down-` and `-total-value-color` still work, but go in 1.3.0, and a warning in the console shows them. They set one colour without a contrast check; `--tablechart-value-on-dark` and `--tablechart-value-on-light` replace them.

### Fixed

- A chart whose width changes is rendered before the next frame is shown. Before, it was shown scaled for a frame or two, so the page jumped.
- After a chart is built, a change of colour, such as to dark mode, changes its text at once. Before, the text took the time of the whole build again.
- A scatter chart keeps the room it needs before it is rendered. Before, the page moved down by about a third of its width when it appeared.
- On a scatter chart with steps, a marker grows at its step. Before, it only faded in, because it had grown while still hidden.
- A chart with steps and gridlines or a quadrant builds smoothly in Safari. Its lines now stop around the text as they do without steps; the mask they had made Safari draw the chart again on every frame.



## [1.2.2] - 2026-10-30

### Added

- An animation playground in the docs, under Styling: sliders for the speed, the stagger and the time of a chart, with the CSS to copy. It shows how the settings work together before you set them.
- `--tablechart-animation-min`, the shortest a chart takes to build: 0.5s by default. A chart with few columns no longer looks rushed.
- `--tablechart-waterfall-stagger-factor`, how many times the stagger a waterfall has: 2.4 by default, so it still builds column by column.
- `--tablechart-series-color-end` and `--tablechart-slice-color-end`, with `--tablechart-series-color-start` and `--tablechart-slice-color-start` as other names for the first colour: lines, parts and slices go from one colour to another in even steps. If both ends have enough contrast, every step in between has it too.
- `--tablechart-animation-speed`, to make every chart faster or slower, such as `1.25` for a quarter faster. All times scale together.


### Changed

- The parts of a stacked column or bar have a gap of 1px between them, but not at the zero line. Two parts in similar colours stay apart. `--tablechart-stack-gap` sets it.
- A number inside a bar has at least 4.5:1 with the bar: in the background colour if that has enough, else a bit lighter or darker, else black or white. Before, a number on a middle colour could have less than 4.5:1.
- With `debug`, a warning in the console shows a line, slice or bar with a contrast below 3:1 with the background. That is the minimum for parts of a chart (WCAG 1.4.11).

### Fixed

- Every chart type has the same animation defaults: 0.4s per element, a stagger of 0.25, `ease-in-out`, and 0.5s to 2s for a whole chart. In 1.2.0, a column chart with 10 or more columns took up to 3s.



## [1.2.0] - 2026-10-28

### Added

- Summaries! They need a separate import from `@martinomagnifico/tablechart/summary`. Summaries are important for screen readers and print.
- A line over columns, with `data-chart="line"` on a column header.
- `data-chart-values` and the `values` option: which values a line shows. A long line shows only its key values.
- Notes: a column with `data-note`, shown as a line at its row and in the tooltip.
- A `quadrant` annotation for scatter charts, and one step for a scatter with `data-fragment`.
- `--tablechart-bubble-min`, so the smallest bubble stays visible.

### Changed

- Values on a line keep clear of the line, the markers and each other, if possible.
- Line and area charts have a tick above each name. `data-chart-ticks="false"` turns them off.
- Scatter markers have an edge in the background colour, so they stand apart from lines and each other.
- Bars put their numbers after the bar by default, as columns put them above. `data-chart-labels="inside"` puts them inside, as on columns.
- Badges are rounded boxes instead of ellipses. They take less room.
- A few columns or bars start one after the other again, and their numbers come when the column is nearly grown. Many columns still grow almost together.

### Fixed

- Holes in a line come with the line, not after the build.
- A legend box is no longer shown empty before its names.
- Triangle markers are centred on their value.
- Names of a long line no longer wait seconds after the build.
- Grouped columns and bars no longer grow after the first resize.



## [1.1.3] - 2026-10-26

### Changed

- Fixes charts that should be shown directly. Labels and annotations now also show immediately.
- Trend and bracket lines stop at their badge from the start. Before, they ran through it until the chart was built.
- Gridlines leave a gap for a badge, as they do for text. The gap appears with the badge.
- Badge backgrounds no longer fade in. A fading background showed as a grey box over the shapes.
- The mask under a badge goes on when the shapes under it are done. Before, it waited for the whole chart.

### Added

- `atOnce` in `setShown(state, shown, atOnce)` from `@martinomagnifico/tablechart/core`. It shows or hides a chart without transitions, with `AT_ONCE_CLASS`.
- `numbers: false` for a chart type without numbers on the chart, such as a scatter. Its numbers then stay out of the layout.

### Fixed

- Legend keys no longer fade in when printing or when a chart is shown at once.
- Removed a layout for hidden scatter plot labels to increase performance. 



## [1.1.2] - 2026-10-24

### Changed

- Numbers and the names now change colour instead of opacity. This improves performance a lot.
- The gaps in the gridlines under text now come with their text, in a chart without steps without a mask. Before, they came only after the whole chart had built.

### Added
- `data-axis="y"` on a reference line, for a line across a scatter chart. Before, a reference line on a scatter could only go up.

### Fixed
- A vertical reference line on a scatter chart now ends at the axis. 
- A reference lines no longer cover texts.
- A reference line no longer covers small markers.
- Annotations on a scatter or line chart timing fix.



## [1.1.1] - 2026-10-23

### Changed

- Columns and bars now grow in 0.8s with an ease-in-out, and overlap more to avoid stutter.
- Numbers now fade in as one group to avoid Safari issues.
- Gaps in lines and gridlines now switch on instead of fading.
- The mask under an annotation label is now set when the chart has built, not during the build.

### Fixed

- A value of zero no longer shows a sliver of a column or bar under the axis.



## [1.1.0] - 2026-10-23

### Added

- Scatter and bubble charts: `data-chart="scatter"`. The first additional type, in `@martinomagnifico/tablechart/additional-types` or `tablechart-additional-types.js`. It is in a script of its own, so a page without a scatter chart does not load it.
- `addType()`, to add an additional type.
- A value axis with `data-chart-axis`, and gridlines with `data-chart-grid`. Off by default, because the numbers on the bars already show the values. A scatter chart always has its axes.
- `data-chart-scale` for a scale of your own, such as 0 to 100%. On a scatter chart also `-x` and `-y`.
- Reference lines: `data-annotation="reference"`, at a value, the mean or the median. For a target, or the mean and median of a histogram.
- `data-chart-animate="false"`, for a chart that should just be there, without waiting to scroll into view.
- `--tablechart-axis-text-color` and `--tablechart-name-color`, so the numbers on an axis can be lighter or darker than the names.

### Changed

- A line chart with three lines or more now shows its numbers where there is room, above or below the marker. Before, they were all left out, so you only saw them in the tooltip.

### Removed

- The old CSS variable names from 1.0.4, and `up` and `across` for `animate`. Deprecated since 1.0.4.
- `hover` and `data-chart-hover`. Use `tooltip` and `data-chart-tooltip`. Deprecated since 1.0.5, when tooltips replaced the numbers that appeared on hover.



## [1.0.7] - 2026-10-16

### Added

- A `tooltipparent` option. Can by body or any other selector. 

### Changed

- The text of a tooltip has the size of the chart's text on the screen, also when the chart is scaled.
- A scroll closes a tooltip, like a key. It opens again when the mouse moves.

### Fixed

- After a scroll, a tooltip could show at the top of the window, for a row that had scrolled away.
- The arrow of a tooltip points at the middle of its row and stops just short of it, at every size. It was a little to the right, and on a large screen it covered the column or marker.



## [1.0.6] - 2026-10-16

### Changed

- Any key closes a tooltip, not only Escape.
- Only a mouse that moves opens a tooltip.
- A Markdown table with chart attributes is wrapped in a `figure`, not a `div`.
- The console asks for a `figure` when a chart is another element.



## [1.0.5] - 2026-10-16

### Added

- Tooltips: on a chart that leaves some (or all) numbers out, hovering or tapping, shows tooltips now. `tooltip` and `data-chart-tooltip`: `"auto"` by default, `true` always, `false` never.
- `--tablechart-tooltip-surface`, `-color`, `-border`, `-radius`, `-padding` and `-shadow`.
- The `table` option and `data-chart-table`: the table under the chart, always, in print, or in print when the chart does not show all its numbers.
- `PRINTING_CLASS` in the building blocks, to get a chart ready for print. See the API reference.

### Changed

- A number left out for lack of room is shown in the tooltip, not on the chart.

### Fixed

- Every chart is printed whole, also one that had not scrolled into view or was still building, in every browser. A chart is not split over two pages.

### Removed

- The band behind a row that is pointed at, and `--tablechart-pointer-color`: the tooltip shows the row.

### Deprecated

- The `hover` option and `data-chart-hover`, now `tooltip` and `data-chart-tooltip`. Removed in the next minor version.


## [1.0.4] - 2026-10-14

### Added

- `--tablechart-animation-element-duration`, `--tablechart-animation-stagger` and `--tablechart-animation-max`: the time of one element, when the next one starts, and a ceiling for a whole chart, which is 4x the standard element duration, so 2s by default.
- `data-chart-animate="sweep"` on a donut draws the ring in one sweep, and on a waterfall builds it at one speed.

### Changed

- A large chart builds within 2s: the starts of its elements move closer together.
- A waterfall grows column by column, one after the other: its stagger is 0.6 by default. Under the maximum its columns get shorter.
- CSS variables that set the same part of a chart now start there variable name in the same way, such as `--tablechart-animation-` and `--tablechart-name-`. See the list of old and new names on the CSS variables page.
- `--tablechart-name-size` now sets all names, also those under the bars.
- The callout of an annotation is now called the badge in the docs, like its variables.
- `data-chart-animate` and the `animate` option take `grow` and `sweep`, the same on every chart type. `up` and `across` are the old names.
- The types are now `tablechart.d.mts` and `tablechart-core.d.mts`, next to the ES modules, and share `tablechart-shared.d.mts` like the modules share their code. They are made with rolldown-plugin-dts instead of API Extractor.

### Fixed

- With steps, the closing total of a waterfall grows from the baseline if the column before it is not there yet.
- Importing `@martinomagnifico/tablechart/core` in TypeScript no longer fails with "Cannot find name 'TablechartChart'".

### Deprecated

- The old variable names and the animate values `up` and `across`, removed in the next minor version. A message in the console shows the ones a page still uses.


## [1.0.3] - 2026-10-11

### Added

- Changes to handling of JSON data sources. A header row written in the figure table markup, if missing from the data source, is then used.
- Values below zero on column, bar, line, area and waterfall charts, also in stacks.

### Changed

- A waterfall builds one step at a time: a column grows, then its connector draws, then the next column.

### Removed

- The `closing` option and `data-chart-closing`. The last total of a waterfall always grows from the last connector to the baseline.

### Fixed

- A chart's hidden table no longer adds empty pages in print.


## [1.0.2] - 2026-10-10

### Added

- Value by value steps: `data-fragment` on a cell. Cells go column by column, so one line is shown value by value before the next.
- This works on any chart with several value columns. Stacks are built piece by piece, and the total comes with the last piece.

### Fixed

- In a chart with steps, the legend is shown from the start.

### Changed
- Coordinates in the drawing now have at most two decimals.


## [1.0.1] - 2026-10-10

### Fixed
- In a donut with steps, the number no longer shows in the beginning.



## [1.0.0] - 2026-10-10

Now at version 1!

### Added

- Scale break on bar charts.
- `--tablechart-break-gap` for the space between the lines of a scale break.
- Step by step charts with `data-fragment`, with Previous and Next buttons and a small API. Moved from reveal.js-tablechart.
- The `closing` option and `data-chart-closing` for the last total of a waterfall.
- `--tablechart-inside-align` for numbers inside bars: `start`, `center` or `end`.

### Changed

- The last total of a waterfall grows down from the step before it.
- Some styling changes for bar and column values.
- Waterfall connectors draw from left to right, and wait for both columns they join.
- A line or area is now a single path, revealed by a clip. Dashes keep their pattern, areas have no seams.
- Scale break lines are solid by default, with round ends.
- The zigzag of a scale break is now one up-down-up across each column, and right-left-right for bars.
- No scale break on line and area charts. Those were uncomprehensible.

### Fixed

- Scale breaks on grouped column charts cut each column at its own width.




## [0.1.3] - 2026-10-07

### Fixed

- Fixed a layout issue with aspect ratio.



## [0.1.2] - 2026-10-07

### Added

- Smooth lines and areas: `data-chart-shape="smooth"`, or the `shape` option for every chart. The curve goes through every value and never overshoots them (monotone cubic interpolation), so it shows no peak or dip that is not in the data. A missing value still splits the line, and in a stack each area follows the curve of the one below it.
- The `shape` option: `"straight"` (the default), `"step"` or `"smooth"`. `data-chart-shape` on a figure overrides it, so `data-chart-shape="straight"` turns a chart back.
- Lines and areas that grow up from zero: `data-chart-animate="up"`, or `animate: "up"` for every chart. `data-chart-animate="across"` is the opposite. Other chart types are not affected.
- The moment a chart builds inside an element that animates in can be set: `data-chart-entrance` on a figure, or the `entrance` option, from `0` (when the element starts to move) to `1` (when it is in). It is `0.5`, halfway, by default, as before.
- With `debug: true`, a message in the console shows how long each chart takes to build and to render, with a warning above 50 ms.

### Fixed

- A step line (`data-chart-shape="step"`) now takes as long to build as other lines. Its rises and drops are drawn quickly, so the line no longer stops moving to the right while it goes up or down.
- A line or area with more than seven values takes no longer to build than one with seven: six stagger steps in all. It was one step per value, so a long line was much slower than a short one.
- The fill of an area fades in at an even speed while its line builds, so it is no longer there before the line.
- A line or bar chart with many rows renders much faster. A layout now reads the size of every number and name at once, before it places anything: 10,000 rows took 23 to 65 seconds and now take well under a second.
- A chart with about 100,000 rows or more no longer stops with an error.
- After a resize, a line chart whose first number is hidden, such as on a line out of focus, keeps the room for the numbers above it.



## [0.1.1] - 2026-10-05

### Fixed

- The key under a donut is no longer made smaller when a name does not fit a column: its names are not in columns.
- Removed some comments



## [0.1.0] - 2026-10-04

### Added

- The legend of an area chart has a square in front of each name.
- Each line of a chart with several lines has its own marker: a filled circle, an open circle, a filled square, an open square, a filled diamond and an open diamond, then from the start again. `data-marker` on a column header sets another, such as `square` or `diamond open`. The legend shows the same points. Points have `data-marker` with their shape, and `data-open` when they are open.
- `data-line="dashed"` or `data-line="dotted"` on a column header makes a dashed or dotted line. It is shown from left to right when the chart builds. The legend shows the same line. `--tablechart-dash` and `--tablechart-dot` set the pattern.



## [0.0.8]

### Changed

- The figure and the table of a chart get the chart's title as their name, with `aria-labelledby`, so a screen reader that jumps to the table reads the title and the unit too. A figure or table with a name of its own keeps it.
- If a donut has no total row, a hidden row with the sum is added to the bottom of its table, so screen readers read the total with a name. The `totallabel` option sets the name, "Total" by default.
- All text in the drawing is `inert`, so Safari with VoiceOver does not read it.
- A full stop, hidden from sight, is put before each line break in the title, so a screen reader pauses between the title and the subtitle.
- The drawing, its names and its legend have `aria-hidden="true"`. The names and the legend are also `inert`, because Safari with VoiceOver read them otherwise. Screen readers read the table, which has the same names and numbers, so they no longer read everything twice.



## [0.0.7]

### Added

- If JavaScript does not run, the table is shown instead of the chart, with `@media (scripting: none)`.
- The names beside the bars of a bar chart wrap if they are wider than `--tablechart-name-max`, 40% of the chart by default. The chart gets taller if a wrapped name needs it.
- A bar chart keeps room after its bars only for the numbers that stand there: the totals of a stacked chart, the numbers of a grouped one, or numbers that do not fit inside their bar. If every number fits inside, the bars use the whole width.
- `--tablechart-type: bar` on a column chart shows it as a bar chart, and `--tablechart-type: column` does the opposite. Set it in a container query or a media query, and the chart is built again as the other kind when the query applies.
- The names under the bars are larger by default: `--tablechart-category-size` is 0.95em. The numbers are 1.3 times the names, so they stay the same size.
- The build makes four files: `tablechart.mjs` (one ES module), `tablechart.js` (for a script tag), `tablechart.css` and `tablechart.d.ts` (all types in one file).
- `@martinomagnifico/tablechart/core` has the building blocks under `init()` and `create()`: `prepare`, `build`, `layout`, `setShown`, `relabel` and `unbuild`, for a script or plugin that decides itself when a chart is built and shown.
- `create(element, options)` makes a chart of one element, and returns it. Each chart is also on its element as `element.tablechart`, with `refresh()` and `destroy()`. `init()` returns these charts in `charts`.
- `init()` returns `refresh()`, which renders every chart again, for example after a script has changed the text of a chart.
- If the `lang` attribute of the page changes, the charts are rendered again a moment later, so new text that is longer or shorter fits.
- The `langattribute` option is used everywhere: to read keys from the table and to put them on the names in the chart, not only to write them on the table. `false` turns translation keys off.
- `data-chart-keys` on a figure adds translation keys to its names, starting with its value: `harvest-row1` for a row, `harvest-col1` for a column header. It replaces `data-chart-prefix`. An `id` on a figure no longer adds keys.
- With more than three lines, the colour steps between lines are smaller, so the last line is still `--tablechart-series-min` of its colour, now 40% by default.
- If a chart has numbers that were left out because there is no room for them, pointing at a row, or tapping it, shows the numbers of that row, with a faint band behind the row. The other numbers are hidden for that time. The `hover` option, or `data-chart-hover="false"` on a figure, turns it off. `--tablechart-pointer-color` sets the colour of the band. In a chart that can be pointed at, the numbers in the plot cannot be selected.



## [0.0.6]

### Added

- Area chart, `data-chart="area"`: a line chart with the space between each line and zero filled. `--tablechart-area-opacity` and `--tablechart-area-color` set the fill.
- `data-chart-stack` on a column, bar, line or area chart with several value columns: the values of a row are on top of each other. Columns and bars show the total of the row. A number is shown inside its part if it fits.
- `data-chart-shape="step"` on a line or area chart: each value is flat across its row. A step chart has no markers and shows a number only where the value changes. A number wider than its rows is left out.



## [0.0.5]

### Added

- First version: column, bar, line, waterfall and donut charts, with annotations, legends and CSS variables.
- A chart builds when it scrolls into view. `threshold` sets how much of it must be in view, and `replay` builds it again each time it comes back into view.
- If a chart is inside something that animates in, it builds when that animation is halfway. If that element is still invisible (opacity 0) when the chart scrolls into view, the chart waits until the element starts to animate in, or becomes visible.
- `--tablechart-bar-max` sets the widest a column, step or bar may be: 60px by default, in `px`, `%`, `em` or `rem`, or `none` for no maximum.
- Row and line numbers in the markup start at 1: a bracket's `data-from` and `data-to`, an annotation's `data-series`, and the `data-series` and `data-slice` attributes on lines, markers, names and slices.
- A break in the scale is cut out of the bars with a mask, so the background behind the chart shows through the gap, whatever it is.
- The gaps between donut slices are cut out of the ring with a mask, so the background shows through. `--tablechart-slice-gap` sets their width. `--tablechart-slice-gap-color` is gone.
- A class on a table row is copied to its bar, slice, number and name, so one class styles everything drawn for that row. Bars have `data-row`, counted from 1.
- A number inside a bar is dark or light, whichever reads on the colour of the bar. The ink variables still set it.
- `--tablechart-surface` is the browser's page background by default (`Canvas`), so it follows `color-scheme`: white in light mode and dark in dark mode. Only the lighter colours of lines and slices are mixed with it.
- Open markers on a line and the callout of a bracket or trend arrow are cut out of the shapes under them with a mask, so the background behind the chart shows through. `--tablechart-badge-surface` has no default.
- Grouped column and bar charts: if the table has more than one value column, each row is a group with one bar per column, and the names are in a legend.
- A bar chart is at least tall enough for a number beside every bar, so it gets taller on a narrow screen instead of hiding its numbers.
- `--tablechart-min-height`: on a narrow screen, a chart is never less high than this, 200px by default. Below that width, the height stays the same.
- In a waterfall, and a column chart with numbers inside, a number only goes inside its bar if it fits in the width too. If one number does not fit, all numbers go outside.
- The numbers of a grouped chart get smaller together to fit, down to 70% of their size. If they still do not fit, none of them are shown, so they never disappear one by one while the chart gets narrower.
- The names under the bars get smaller together if one does not fit its column, down to 70%. They stay centred under their bars.
- The rules for labels are in one place (`functions/labels.ts`), so every chart type uses the same ones.
