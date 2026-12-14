// What the layouts share: the colour of a series, the numbers as text, and the names of the rows.
import { type Ask, type Data, nameOpacity } from "../data";
import type { Text } from "../scene";
import { textHeight, textSize, textWidth, wrappedHeight } from "../measure";
import { type CssSettings, PLAIN_CSS } from "../css-settings";
import { fitOf, thinNames } from "../place/fit";
import { slotsOf } from "../row-groups";
import { NAME_PADDING, NAMES_LEAST, wrapOf } from "./names-wrap";

/** The colour of series `series`: `--tablechart-color-n`, or else a step of the range of the chart; fainter if another one stands out. */
export const inkOf = (series: number): string => `--n:${series}; --m: var(--_muted-${series + 1}, 0); --palette: var(--tablechart-color-${series + 1});`;

// tablechart.css has the colours of this many series by `data-series`, so their elements need no inline style for them.
export const SERIES_IN_CSS = 12;

/** The inline style of an element with `data-series` for `series`: empty, unless tablechart.css has no rule for it. */
export const inkInline = (series: number): string => (series < SERIES_IN_CSS ? "" : inkOf(series));

/** The translation key of the name of `row`, if the table has one. */
export const nameKey = (data: Data, row: number): Pick<Text, "translation"> => {
	const key = data.keys?.[row];
	return key && data.keyAttribute ? { translation: [data.keyAttribute, key] } : {};
};

/** The translation key of the name of `series`, if its header has one. */
export const seriesKey = (data: Data, series: number): Pick<Text, "translation"> => {
	const key = data.series[series]?.key;
	return key && data.keyAttribute ? { translation: [data.keyAttribute, key] } : {};
};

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

/**
 * The names under the columns or points, wrapped if a word fits its column, else smaller or thinned out; they show once the chart is
 * built. Each hangs from the top of the row of names, `row` high.
 */
export const namesUnder = (data: Data, ask: Ask, band: number, height: number, line: number, layer: Element, left = 0, row = textHeight(layer, "tablechart-name")): Text[] => {
	const single = textHeight(layer, "tablechart-name");
	const top = height - row;
	const slots = slotsOf(data.names.length, ask.hidden);
	const right = left + band * slots.count;
	const shown = data.names.flatMap((name, row) => (slots.isOn(row) ? [{ name, row }] : []));
	const runs = withoutCutEnds(runsOf(shown.map(({ name }) => name)).map(({ row, length }) => ({ row: shown[row].row, length })));
	const size = textSize(layer, "tablechart-name");
	const widths = runs.map(({ row }) => textWidth(data.names[row], layer, "tablechart-name"));
	const wrap = runs.every(({ length }) => length === 1) ? wrapOf(runs.map(({ row }) => data.names[row]), band, layer, NAMES_LEAST) : null;
	const wraps = (index: number) => !!wrap && widths[index] * wrap.scale > wrap.room;
	const fit = wrap ? wrap.scale : fitOf(runs.map(({ length }, index) => (widths[index] + size * NAME_PADDING) / length), band, NAMES_LEAST);
	const scale = fit || 1;

	// A name at an end stays inside the chart, rather than centred under its row past the edge. The name of a run starts at its first row.
	const names = runs.map(({ row, length }, index) => {
		const width = wrap && wraps(index) ? wrap.room : widths[index] * scale;
		const tall = wrap && wraps(index) ? wrappedHeight(data.names[row], layer, "tablechart-name", wrap.room / wrap.scale) * wrap.scale : single * scale;
		const style = wrap && wraps(index) ? `--_wrap: ${Math.round(wrap.room * 100) / 100}px; --_align: center; --_break: normal;` : "";
		const y = top + tall / 2;
		const half = width / 2;
		const middle = left + (slots.at(row) + 0.5) * band + (length > 1 ? size * RUN_PADDING + half : 0);
		const x = Math.min(Math.max(middle, left + half), right - half);
		return { ...textMark(`name|${row}`, row, x, y, data.names[row], nameOpacity(ask, data.series.length, row), style), fit: scale < 1 ? scale : undefined, source: { row }, ...nameKey(data, row) };
	});

	// The name of a hidden row is between the names around it, unseen.
	const unseen = data.names.flatMap((name, row) => (slots.isOn(row) ? [] : [{ ...textMark(`name|${row}`, row, left + slots.at(row) * band, top + single / 2, name, 0), source: { row }, ...nameKey(data, row) }]));
	const fitting = fit ? names : thinNames(names, (name) => textWidth(name.text, layer, "tablechart-name"), line);
	return [...fitting, ...unseen];
};

// Between a name before the bars and the plot, in pixels.
export const NAME_GAP = 8;

export interface Beside {
	/** The room for the names before the bars, and the widest a name may be before it wraps. */
	gutter: number;
	widest: number;

	/** Between a name and the plot. */
	gap: number;
}

/** The room for the names before the bars: as wide as the widest, but no wider than `--tablechart-name-max`, 40% of the width. */
export const besideOf = (data: Data, width: number, layer: Element, css: CssSettings = PLAIN_CSS): Beside => {
	const { nameMax } = css;
	const most = "pixels" in nameMax ? nameMax.pixels : width * nameMax.share;
	const longest = data.names.reduce((wide, name) => Math.max(wide, textWidth(name, layer, "tablechart-name")), 0);
	const widest = Math.min(longest, most);
	const gap = css.nameGap ?? NAME_GAP;
	return { gutter: widest + gap + 4, widest, gap };
};

/** The names before the bars, right-aligned against the gutter; a name wider than the room wraps onto more lines. */
export const namesBefore = (data: Data, ask: Ask, band: number, beside: Beside, layer: Element): Text[] => {
	const slots = slotsOf(data.names.length, ask.hidden);

	// Rows lower than a name shrink names down to `NAMES_LEAST`, then show every Nth name.
	const tall = textHeight(layer, "tablechart-name") * 1.1;
	const scale = band >= tall ? 1 : Math.max(NAMES_LEAST, band / tall);
	const every = band >= tall * scale ? 1 : Math.ceil((tall * scale) / band);

	return data.names.map((name, row) => {
		const middle = (slots.at(row) + (slots.isOn(row) ? 0.5 : 0)) * band;
		const wide = textWidth(name, layer, "tablechart-name") * scale;
		const wraps = wide > beside.widest + 0.5;
		const width = wraps ? beside.widest : wide;
		const style = wraps ? `--_wrap: ${Math.round(beside.widest * 100) / 100}px;` : "";
		const shown = !!nameOpacity(ask, data.series.length, row) && slots.isOn(row) && slots.at(row) % every === 0;
		return { ...textMark(`name|${row}`, row, beside.gutter - beside.gap - width / 2, middle, name, shown ? 1 : 0, style), ...(scale < 1 ? { fit: scale } : {}), source: { row }, ...nameKey(data, row) };
	});
};

/** The height of the tallest name before the bars, with those that wrap. */
export const tallestBeside = (data: Data, beside: Beside, layer: Element): number =>
	data.names.reduce((tallest, name) => (textWidth(name, layer, "tablechart-name") > beside.widest + 0.5 ? Math.max(tallest, wrappedHeight(name, layer, "tablechart-name", beside.widest)) : tallest), 0);
