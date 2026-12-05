// What the layouts share: the colour of a series, the numbers as text, and the names of the rows.
import { type Ask, type Data, nameOpacity } from "../data";
import type { Text } from "../scene";
import { textHeight, textSize, textWidth, wrappedHeight } from "../measure";
import { cssLength } from "../../js/shared/settings";
import { fitOf, thinNames } from "../place/fit";
import { slotsOf } from "../row-groups";

/** The colour of series `series`: `--tablechart-color-n`, or else a step of the range of the chart; fainter if another one stands out. */
export const inkOf = (series: number): string => `--n:${series}; --m: var(--_muted-${series + 1}, 0); --palette: var(--tablechart-color-${series + 1});`;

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
	const slots = slotsOf(data.names.length, ask.hidden);
	const right = left + band * slots.count;
	const shown = data.names.flatMap((name, row) => (slots.isOn(row) ? [{ name, row }] : []));
	const runs = withoutCutEnds(runsOf(shown.map(({ name }) => name)).map(({ row, length }) => ({ row: shown[row].row, length })));
	const size = textSize(layer, "tablechart-name");
	const widths = runs.map(({ row }) => textWidth(data.names[row], layer, "tablechart-name"));
	const fit = fitOf(runs.map(({ length }, index) => (widths[index] + size * NAME_PADDING) / length), band, NAMES_LEAST);
	const scale = fit || 1;

	// A name at an end stays inside the chart, rather than centred under its row past the edge. The name of a run starts at its first row.
	const names = runs.map(({ row, length }, index) => {
		const half = (widths[index] * scale) / 2;
		const middle = left + (slots.at(row) + 0.5) * band + (length > 1 ? size * RUN_PADDING + half : 0);
		const x = Math.min(Math.max(middle, left + half), right - half);
		return { ...textMark(`name|${row}`, row, x, y, data.names[row], nameOpacity(ask, data.series.length, row)), fit: scale < 1 ? scale : undefined, source: { row } };
	});

	// The name of a hidden row is between the names around it, unseen.
	const unseen = data.names.flatMap((name, row) => (slots.isOn(row) ? [] : [{ ...textMark(`name|${row}`, row, left + slots.at(row) * band, y, name, 0), source: { row } }]));
	const fitting = fit ? names : thinNames(names, (name) => textWidth(name.text, layer, "tablechart-name"), line);
	return [...fitting, ...unseen];
};

// Between a name before the bars and the plot, in pixels.
export const NAME_GAP = 8;

export interface Beside {
	/** The room for the names before the bars, and the widest a name may be before it wraps. */
	gutter: number;
	widest: number;
}

/** The room for the names before the bars: as wide as the widest, but no wider than `--tablechart-name-max`, 40% of the width. */
export const besideOf = (data: Data, width: number, layer: Element): Beside => {
	const figure = layer.closest("figure");
	const asked = figure instanceof HTMLElement ? getComputedStyle(figure).getPropertyValue("--tablechart-name-max").trim() : "";
	const share = /^\d+(\.\d+)?%$/.test(asked) ? Number.parseFloat(asked) / 100 : NAME_MAX;
	const most = figure instanceof HTMLElement && asked && !asked.endsWith("%") ? (cssLength(figure, 1, "--tablechart-name-max", "40%") ?? width * share) : width * share;
	const longest = data.names.reduce((wide, name) => Math.max(wide, textWidth(name, layer, "tablechart-name")), 0);
	const widest = Math.min(longest, most);
	return { gutter: widest + NAME_GAP + 4, widest };
};

// A name before the bars is at most this share of the width of the chart, as in the published library.
const NAME_MAX = 0.4;

/** The names before the bars, right-aligned against the gutter; a name wider than the room wraps onto more lines. */
export const namesBefore = (data: Data, ask: Ask, band: number, beside: Beside, layer: Element): Text[] => {
	const slots = slotsOf(data.names.length, ask.hidden);

	// Rows lower than a name, as in a box that the chart fills, show every so many names.
	const tall = textHeight(layer, "tablechart-name") * 1.1;
	const every = band >= tall ? 1 : Math.ceil(tall / band);

	return data.names.map((name, row) => {
		const middle = (slots.at(row) + (slots.isOn(row) ? 0.5 : 0)) * band;
		const wide = textWidth(name, layer, "tablechart-name");
		const wraps = wide > beside.widest + 0.5;
		const width = wraps ? beside.widest : wide;
		const style = wraps ? `--_wrap: ${Math.round(beside.widest * 100) / 100}px;` : "";
		const shown = !!nameOpacity(ask, data.series.length, row) && slots.isOn(row) && slots.at(row) % every === 0;
		return { ...textMark(`name|${row}`, row, beside.gutter - NAME_GAP - width / 2, middle, name, shown ? 1 : 0, style), source: { row } };
	});
};

/** The height of the tallest name before the bars, with those that wrap. */
export const tallestBeside = (data: Data, beside: Beside, layer: Element): number =>
	data.names.reduce((tallest, name) => (textWidth(name, layer, "tablechart-name") > beside.widest + 0.5 ? Math.max(tallest, wrappedHeight(name, layer, "tablechart-name", beside.widest)) : tallest), 0);
