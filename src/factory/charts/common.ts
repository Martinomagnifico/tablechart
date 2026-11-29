// What the layouts share: the colour of a series, the numbers as text, and the names of the rows.
import type { Ask, Data } from "../data";
import type { Text } from "../scene";
import { textWidth } from "../frame";

/** The colour of series `series`: `--tablechart-color-n`, or else a step of the range of the chart. */
export const inkOf = (series: number): string => `--n:${series}; --tf-ink: var(--tablechart-color-${series + 1}, var(--tf-range));`;

/** A number as the table has it, without the noise of adding up. */
export const numberText = (value: number): string => String(Math.round(value * 100) / 100);

export const textMark = (key: string, row: number, x: number, y: number, text: string, opacity: number, style = ""): Text => ({
	kind: "text",
	key,
	class: key.startsWith("name") ? "tf-name" : "tf-value",
	style,
	row,
	x,
	y,
	text,
	opacity,
});

/** The names under the columns or points; they show once the chart is built. */
export const namesUnder = (data: Data, ask: Ask, band: number, height: number, line: number): Text[] =>
	data.names.map((name, row) => textMark(`name|${row}`, row, (row + 0.5) * band, height - line * 0.6, name, ask.empty ? 0 : 1));

/** The names before the bars, right-aligned against the gutter. */
export const namesBefore = (data: Data, ask: Ask, band: number, gutter: number, layer: Element): Text[] =>
	data.names.map((name, row) => textMark(`name|${row}`, row, gutter - 8 - textWidth(name, layer) / 2, (row + 0.5) * band, name, ask.empty ? 0 : 1));
