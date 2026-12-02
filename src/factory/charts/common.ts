// What the layouts share: the colour of a series, the numbers as text, and the names of the rows.
import type { Ask, Data } from "../data";
import type { Text } from "../scene";
import { textHeight, textSize, textWidth } from "../measure";
import { fitOf, thinNames } from "../place/fit";

/** The colour of series `series`: `--tablechart-color-n`, or else a step of the range of the chart. */
export const inkOf = (series: number): string => `--n:${series}; --palette: var(--tablechart-color-${series + 1});`;

export const textMark = (key: string, row: number, x: number, y: number, text: string, opacity: number, style = ""): Text => ({
	kind: "text",
	key,
	class: key.startsWith("name") ? "tablechart-name" : "tablechart-value",
	style,
	row,
	x,
	y,
	text,
	opacity,
	frame: key.startsWith("name"),
});

// The room a name keeps to the next one, in em, and how small names get before some are left out, as in the published library.
const NAME_PADDING = 0.2;
const NAMES_LEAST = 0.7;

/** The names under the columns or points, smaller or thinned out if they do not fit; they show once the chart is built. */
export const namesUnder = (data: Data, ask: Ask, band: number, height: number, line: number, layer: Element, left = 0): Text[] => {
	const y = height - textHeight(layer, "tablechart-name") / 2;
	const right = left + band * data.names.length;
	const widths = data.names.map((name) => textWidth(name, layer, "tablechart-name"));
	const padding = textSize(layer, "tablechart-name") * NAME_PADDING;
	const fit = fitOf(widths.map((width) => width + padding), band, NAMES_LEAST);
	const scale = fit || 1;

	// A name at an end stays inside the chart, rather than centred under its row past the edge.
	const names = data.names.map((name, row) => {
		const half = (widths[row] * scale) / 2;
		const x = Math.min(Math.max(left + (row + 0.5) * band, left + half), right - half);
		return { ...textMark(`name|${row}`, row, x, y, name, ask.empty ? 0 : 1), fit: scale < 1 ? scale : undefined, source: { row } };
	});

	return fit ? names : thinNames(names, (name) => textWidth(name.text, layer, "tablechart-name"), line);
};

// Between a name before the bars and the plot, in pixels.
export const NAME_GAP = 8;

/** The names before the bars, right-aligned against the gutter. */
export const namesBefore = (data: Data, ask: Ask, band: number, gutter: number, layer: Element): Text[] =>
	data.names.map((name, row) => ({
		...textMark(`name|${row}`, row, gutter - NAME_GAP - textWidth(name, layer, "tablechart-name") / 2, (row + 0.5) * band, name, ask.empty ? 0 : 1),
		source: { row },
	}));
