// The number of a column or bar: past its end, inside its part of a stack, or inside a column under a line; and the totals of stacks.
import { type Ask, type Data } from "../data";
import { written } from "../format";
import { BAR_VALUE_GAP } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { StackNumbers } from "../values/stack";
import { sizeImportance } from "../values/importance";
import type { Place, Text } from "../scene";
import type { Rect } from "./bar-boxes";
import { inkOf, SERIES_IN_CSS, textMark } from "./common";
import { valueClassOf } from "../value-class";
import type { ScaleCut } from "../scale-cut";

// Between the end of a column and its number, in pixels, as in the published library.
export const VALUE_GAP = 4;

/** The widths of the numbers of `series`, in their own size. */
const widthsOf = (data: Data, series: number[], layer: Element): number[] =>
	series.flatMap((one) => data.values[one].flatMap((value) => (value === null ? [] : [textWidth(written(value, data.formats[one]), layer, "tablechart-value")])));

/** The width of the widest number of `series`, in its own size. */
export const widestOf = (data: Data, series: number[], layer: Element): number => Math.max(0, ...widthsOf(data, series, layer));

/** Whether every number fits inside a column `thickness` wide, as under a line in the published library. */
export const fitInside = (data: Data, on: number[], layer: Element, thickness: number): boolean =>
	widthsOf(data, on, layer).every((width) => width <= thickness - 4);

/** The middle of a number a little past the end of a box at `end`: under or left of it if `below` zero, also while it rests. */
export const pastEnd = (across: boolean, at: (value: number) => number, end: number, below: boolean, middle: number, width: number, height: number): [number, number] => {
	const outward = below ? -1 : 1;
	return across ? [at(end) + (BAR_VALUE_GAP + width / 2) * outward, middle] : [middle, at(end) - (VALUE_GAP + height / 2) * outward];
};

/** A number inside a part: the colour chosen for it, and an edge in the colour of the part if the part has a pattern. */
const insideLook = (series: number, row: number, ask: Ask): Pick<Text, "style" | "data"> => {
	const ink = ask.inks?.[series]?.[row];
	const own = ink && (series >= SERIES_IN_CSS || ink !== ask.plainInks?.[series]) ? ` --_ink: ${ink};` : "";
	return { style: `${inkOf(series)}${own}`,
		data: ask.patterns?.[series] && ask.halos ? { place: "inside", "on-pattern": "" } : { place: "inside" },
	};
};

/**
 * Where a number inside a column can go, the place of `--tablechart-value-align` first; in the middle of a column too short for
 * more. A number at the foot has the foot as its anchor, so it stays there as its column comes or goes.
 */
const insidePlaces = (x: number, foot: number, end: number, height: number, align: Ask["valueAlign"]): Place[] => {
	const middle: Place = { x, y: (foot + end) / 2, anchor: [x, end] };
	if (Math.abs(end - foot) < height * 1.6) return [middle];
	const near = (VALUE_GAP + height / 2) * Math.sign(foot - end);
	const [atEnd, atFoot]: Place[] = [{ x, y: end + near, anchor: [x, end] }, { x, y: foot - near, anchor: [x, foot] }];
	if (align === "start") return [atFoot, atEnd];
	return align === "center" ? [middle, atEnd, atFoot] : [atEnd, atFoot];
};

/** Under a line, a number in a part of a stack: in its middle, else near its end or its foot, where the line leaves room. */
const partPlaces = (x: number, foot: number, end: number, height: number, align: Ask["valueAlign"] = "center"): Place[] =>
	insidePlaces(x, foot, end, height, align).map((place) => ({ ...place, anchor: [place.x, place.y] }));

// The share of the height of a line of text that its digits take.
const DIGITS = 0.56;

// The least room between a number inside its bar and the end of the bar, across and up, in pixels.
const [INSIDE_ACROSS, INSIDE_UP] = [6, 8];

export interface InsideAsk {
	across: boolean;

	/** The ends of the bar along the value axis on the page, and its thickness. */
	foot: number;
	end: number;
	thickness: number;

	/** The size of the number, and the width of the widest one, which says how far the number is from the end. */
	width: number;
	height: number;
	widest: number;
	align: Ask["valueAlign"];
}

/** The middle of a number inside its bar along the value axis: as far from the end, or start, as the widest number is from the sides. */
export const insideAt = ({ across, foot, end, thickness, width, height, widest, align }: InsideAsk): number => {
	if (align === "center") return (foot + end) / 2;
	const along = across ? width : height * DIGITS;
	const least = across ? INSIDE_ACROSS : INSIDE_UP;
	const side = across ? (thickness - height) / 2 : (thickness - widest) / 2;
	const room = Math.max((Math.abs(end - foot) - along) / 2, 0);
	const pad = Math.min(Math.max(side, least), room);
	const inwards = pad + along / 2;
	return align === "start" ? foot + Math.sign(end - foot) * inwards : end - Math.sign(end - foot) * inwards;
};

export interface NumberAsk {
	/** Every number inside its bar, if it fits there (`data-chart-labels`), and the widest of them. */
	within: boolean;
	widest: number;

	/** Which numbers a stack shows, and per series how important each number is. */
	shows: StackNumbers;
	important: (Map<number, number> | null)[];
	data: Data;
	ask: Ask;
	layer: Element;
	across: boolean;

	/** The height of a number, and the share of its size when numbers side by side get smaller together. */
	height: number;
	fit: number;

	/** Under a line: inside the columns, near their ends or their feet, clear of the line; in a stack, the parts move theirs. */
	inside: boolean;
	underLine: boolean;

	/** A break in the scale, if there is one. */
	cut?: ScaleCut | null;
}

export interface Cell {
	series: number;
	row: number;
	value: number | null;
	from: number;
	to: number;
	at: (value: number) => number;
	box: Rect;

	/** The middle of the box across the value axis, and its thickness. */
	middle: number;
	size: number;
}

/** The ends of a bar on the page, or of its longer part if it runs through a break, so a number inside it is clear of the cut. */
const clearOfCut = (cut: ScaleCut | null | undefined, at: (value: number) => number, from: number, to: number): [number, number] => {
	const [low, high] = [Math.min(from, to), Math.max(from, to)];
	if (!cut || low > cut.squeeze.lo || high < cut.squeeze.hi) return [at(from), at(to)];

	const below: [number, number] = [at(low), at(cut.squeeze.lo)];
	const above: [number, number] = [at(cut.squeeze.hi), at(high)];
	return Math.abs(below[1] - below[0]) > Math.abs(above[1] - above[0]) ? below : above;
};

/** The number of one box: side by side past its end, in a stack inside its part if it fits, under a line inside its column. */
export const barNumber = (numberAsk: NumberAsk, { series, row, value, from, to, at, box, middle, size }: Cell): Text => {
	const { within, widest, shows, important, data, ask, layer, across, fit, underLine } = numberAsk;
	const text = written(value ?? 0, data.formats[series]);
	const className = valueClassOf(data, row);
	const width = textWidth(text, layer, className) * fit;
	const height = data.classes[row]?.length ? textHeight(layer, className) : numberAsk.height;
	const length = Math.abs(at(to) - at(from));

	// Under a line, the number of a column too short for it goes past its end, as in the published library.
	const inside = numberAsk.inside && (ask.stacked || length >= height * 1.6);

	// In whole pixels, as the published library measures a text.
	const [wide, high] = [Math.round(width), Math.round(height * fit)];
	const held = within && !ask.stacked && !inside && value !== null && (across ? length >= wide * 1.5 && high <= size : length >= high * 1.6 && wide <= size - 4);
	const fits = !ask.stacked || (across ? length >= wide * 1.5 && high <= size : length >= high * 1.6 && wide <= size - 4);
	const shown = value !== null && !ask.off.has(series) && !ask.empty && !ask.waiting?.(series, row) && fits && shows.parts(row);
	const places = inside ? insidePlaces(middle, at(from), at(to), height, ask.valueAlign) : ask.stacked && underLine ? partPlaces(middle, at(from), at(to), height, ask.valueAlign) : undefined;
	const [foot, end] = clearOfCut(numberAsk.cut, at, from, to);
	const own = { across, foot, end, thickness: size, width, height: height * fit, widest, align: ask.stacked || data.waterfall ? (ask.valueAlign ?? "center") : ask.valueAlign };
	const along = insideAt(own);
	const insideBar = across ? [along, middle] : [middle, along];
	const [x, y] = ask.stacked || held ? insideBar : places ? [places[0].x, places[0].y] : pastEnd(across, at, to, (value ?? 0) < 0, middle, width, height * fit);

	// Its anchor: the middle of its part in a stack, else the end of its bar. Under a line, numbers at the end of the default line up.
	const anchor: [number, number] = ask.stacked || held ? [x, y] : across ? [at(to), middle] : (places?.[0].anchor ?? [middle, at(to)]);
	// Under a line, after the numbers of the line, which keep their places.
	const choice = places ? { places, rank: 2, ...(inside && (!ask.valueAlign || ask.valueAlign === "end") ? { lineUp: "inside" } : {}) } : {};
	const look = ask.stacked || inside || held ? insideLook(series, row, ask) : {};
	const mark: Text = { ...textMark(`value|${series}|${row}`, row, x, y, text, shown ? 1 : 0), class: className, hang: !across, ...look, anchor, source: { series, row }, ...choice, importance: places || held ? undefined : important[series]?.get(row) };

	// Inside a part, a number that comes or goes fades, and is also cut off by its part where the part gets smaller than the number.
	const clipped = ask.stacked || inside || held ? { clip: [box.x, box.y, box.width, box.height] as Text["clip"], size: [width, height] as Text["size"] } : {};
	return { ...mark, ...clipped, ...(fit < 1 ? { fit } : {}) };
};

export interface TotalAsk {
	on: number[];
	levels: { from: number; to: number }[][];
	at: (value: number) => number;

	/** The middle of the stack of a row across the value axis. */
	middleOf: (row: number) => number;
}

/** A total of `row` past `end`, its edge: before it if `end` is below zero. */
const totalAt = ({ shows, data, ask, layer, across, height, fit }: NumberAsk, { on, at, middleOf }: TotalAsk, key: string, row: number, sum: number | null, end: number): Text => {
	const decimals = on.reduce((most, series) => Math.max(most, data.formats[series].decimals), 0);
	const text = written(sum ?? 0, data.formats[on[0] ?? 0], decimals);
	const middle = middleOf(row);
	const className = valueClassOf(data, row);
	const own = (data.classes[row]?.length ? textHeight(layer, className) : height) * fit;
	const [x, y] = pastEnd(across, at, end, end < 0, middle, textWidth(text, layer, className) * fit, own);
	const anchor: [number, number] = across ? [at(end), middle] : [middle, at(end)];
	const waits = on.some((series) => ask.waiting?.(series, row));
	return { ...textMark(key, row, x, y, text, ask.empty || waits || !shows.totals || sum === null ? 0 : 1), class: className, hang: !across, anchor, source: { row }, ...(fit < 1 ? { fit } : {}) };
};

/** The total of each stack past its end, coming with the last part of its stack; on a diverging chart, the sum of each side past its own end. */
export const totalsOf = (numbers: NumberAsk, total: TotalAsk): Text[] => {
	const { data, ask } = numbers;
	const { on, levels } = total;
	const sumOf = (row: number) => data.stack?.total(data, row, on) ?? on.reduce((all, series) => all + (data.values[series][row] ?? 0), 0);
	const important = sizeImportance(data.names.map((_name, row) => on.reduce((sum, series) => sum + (data.values[series][row] ?? 0), 0)), !!ask.ordered, data.pinned);

	return data.names.flatMap((_name, row) => {
		const sides = data.stack?.sides(data, row, on);
		if (sides) {
			const [left, right] = [Math.min(0, ...on.map((series) => levels[series][row].from)), Math.max(0, ...on.map((series) => levels[series][row].to))];
			return [totalAt(numbers, total, `total|${row}|left`, row, sides[0], left), totalAt(numbers, total, `total|${row}`, row, sides[1], right)];
		}
		const end = Math.max(0, ...on.map((series) => levels[series][row].to));
		return [{ ...totalAt(numbers, total, `total|${row}`, row, on.length ? sumOf(row) : null, end), importance: important.get(row) }];
	});
};
