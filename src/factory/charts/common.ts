// What the layouts share: the colour of a series, the numbers as text, and the names of the rows.
import type { Ask, Data } from "../data";
import type { Text } from "../scene";
import { textHeight, textSize, textWidth } from "../measure";
import { fitOf, thinNames } from "../place/fit";

/** The colour of series `series`: `--tablechart-color-n`, or else a step of the range of the chart; fainter if it is out of focus. */
export const inkOf = (series: number): string => `--n:${series}; --m: var(--_muted-${series + 1}, 0); --palette: var(--tablechart-color-${series + 1});`;

/** With a series in focus (`data-kind="focus"`), the others are out of focus, on the figure for the colours. */
export const markFocus = (figure: HTMLElement, data: Data): void => {
	data.series.forEach((_one, series) => {
		if (isMuted(data, series)) figure.style.setProperty(`--_muted-${series + 1}`, "1");
	});
};

export const isMuted = (data: Data, series: number): boolean => data.series.some((one) => one.focus) && !data.series[series].focus;

/** The same, for what only has the figure. */
export const mutedOn = (figure: HTMLElement, series: number): boolean => figure.style.getPropertyValue(`--_muted-${series + 1}`) === "1";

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

// Between the place of the first row of a run and its name, in em.
const RUN_PADDING = 0.3;

interface Run {
	row: number;
	length: number;
}

/** Rows next to each other with the same name, such as the year of each month: one run, with its name once. */
export const runsOf = (names: string[]): Run[] => {
	const runs: Run[] = [];

	names.forEach((name, row) => {
		const last = runs.at(-1);
		if (last && name && names[last.row] === name) last.length++;
		else runs.push({ row, length: 1 });
	});

	return runs;
};

/** A run cut short at an end, such as the last days of a month, has no name if it is less than half of the longest. */
const withoutCutEnds = (runs: Run[]): Run[] => {
	const longest = runs.reduce((most, { length }) => Math.max(most, length), 1);
	if (runs.length <= 2) return runs;
	return runs.filter(({ length }, index) => (index > 0 && index < runs.length - 1) || length >= longest / 2);
};

/** The names under the columns or points, smaller or thinned out if they do not fit; they show once the chart is built. */
export const namesUnder = (data: Data, ask: Ask, band: number, height: number, line: number, layer: Element, left = 0): Text[] => {
	const y = height - textHeight(layer, "tablechart-name") / 2;
	const right = left + band * data.names.length;
	const runs = withoutCutEnds(runsOf(data.names));
	const size = textSize(layer, "tablechart-name");
	const widths = runs.map(({ row }) => textWidth(data.names[row], layer, "tablechart-name"));
	const fit = fitOf(runs.map(({ length }, index) => (widths[index] + size * NAME_PADDING) / length), band, NAMES_LEAST);
	const scale = fit || 1;

	// A name at an end stays inside the chart, rather than centred under its row past the edge. The name of a run starts at its first row.
	const names = runs.map(({ row, length }, index) => {
		const half = (widths[index] * scale) / 2;
		const middle = left + (row + 0.5) * band + (length > 1 ? size * RUN_PADDING + half : 0);
		const x = Math.min(Math.max(middle, left + half), right - half);
		return { ...textMark(`name|${row}`, row, x, y, data.names[row], ask.empty ? 0 : 1), fit: scale < 1 ? scale : undefined, source: { row } };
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
