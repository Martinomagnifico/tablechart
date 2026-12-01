// Columns and bars, side by side or stacked: a box per value, its number at its end, and the names of the rows.
import { type Ask, type Data, levelsOf } from "../data";
import { BAR_VALUE_GAP, NAMES_GAP, sideways, textHeight, textWidth, upright } from "../frame";
import type { Box, Mark, Scene, Text } from "../scene";
import { inkOf, NAME_GAP, namesBefore, namesUnder, textMark } from "./common";
import { axesOf } from "./axes";
import { rowMarksOf } from "./row-marks";
import { written } from "../format";
import { fitOf, leaveOut } from "../fit";
import { compact, groupSizeOf } from "./compact";
import { barMaxOf, groupOf, stackGapOf } from "./group";
import { edgesOf, type Part } from "./edges";
import { edgeShade } from "../shade";
import type { EdgeInks } from "../edge-inks";

/** A box from one place on the value axis to another, at `place` across it; sideways for bars. `cut` is left off at the end of `to`. */
const boxOf = (across: boolean, at: (value: number) => number, from: number, to: number, place: number, thickness: number, cut = 0) => {
	const toward = Math.sign(at(to) - at(from));
	const [start, end] = [at(from), at(to) - toward * Math.min(cut, Math.abs(at(to) - at(from)) / 2)];
	const [low, size] = [Math.min(start, end), Math.abs(end - start)];
	return across ? { x: low, y: place, width: size, height: thickness } : { x: place, y: low, width: thickness, height: size };
};

/** The middle of the end of a box at `end`, a little past it, for its number: under or left of it if `below` zero, also while it rests. */
// Numbers side by side get no smaller than this share, as in the published library.
const GROUP_LEAST = 0.5;

// Between the end of a column and its number, in pixels, as in the published library.
const VALUE_GAP = 4;

const pastEnd = (across: boolean, at: (value: number) => number, end: number, below: boolean, middle: number, width: number, height: number): [number, number] => {
	const outward = below ? -1 : 1;
	return across ? [at(end) + (BAR_VALUE_GAP + width / 2) * outward, middle] : [middle, at(end) - (VALUE_GAP + height / 2) * outward];
};

/** A number inside a stack part: the colour chosen for it, and an edge in the colour of the part if the part has a pattern. */
const insideStyle = (series: number, ask: Ask): string => {
	const ink = ask.inks?.[series] ? ` --_ink: ${ask.inks[series]};` : "";
	const halo = ask.patterns?.[series] && ask.halos ? " --tf-on-pattern: 1;" : "";
	return `--tf-inside: 1; ${inkOf(series)}${ink}${halo}`;
};

type Place = { x: number; y: number; width: number; height: number };

/** A box with its sides on whole pixels, along the value axis and across it. */
const snapBox = (box: Place, across: boolean, snapValue: (value: number) => number, snapAcross: (value: number) => number): Place => {
	const [snapX, snapY] = across ? [snapValue, snapAcross] : [snapAcross, snapValue];
	const [left, top] = [snapX(box.x), snapY(box.y)];
	return { x: left, y: top, width: Math.max(0, snapX(box.x + box.width) - left), height: Math.max(0, snapY(box.y + box.height) - top) };
};

/** A part for its edges, from its box: where it starts and ends along the value axis, and the cut at its end. */
const partOf = (box: Place, series: number, row: number, from: number, to: number, across: boolean, opacity: number): Part => {
	const [low, high] = across ? [box.x, box.x + box.width] : [box.y, box.y + box.height];
	const end = to >= from ? high : low;
	const [place, thickness] = across ? [box.y, box.height] : [box.x, box.width];
	return { series, row, from, to, cut: Math.abs(to - end), place, thickness, opacity };
};

/** The outline of a stack in the mean hue of the series that are on, if one of them needs an edge; your own edge colour comes first. */
const outlineOf = (edges: EdgeInks | undefined, on: number[], inks: (number[] | null)[]): number[] | null => {
	const edged = on.filter((series) => inks[series]);
	if (!edges?.method || !edged.length) return null;
	const own = edged.find((series) => inks[series]?.length === 3);
	if (own !== undefined) return inks[own];
	return edgeShade(on.map((series) => edges.fills[series]), edges.text, edges.surface, edges.method);
};

export const barScene = (table: Data, ask: Ask, layer: Element, across: boolean): Scene => {
	const data = compact(table, ask, groupSizeOf(table.names.length, table.series.length, across ? null : ask.width));
	const gutter = across ? data.names.reduce((widest, name) => Math.max(widest, textWidth(name, layer, "tf-name")), 0) + 12 : 0;
	const frame = across ? sideways(data, ask, layer, gutter) : upright(data, ask, layer);
	const band = (across ? frame.bottom - frame.top : frame.right - frame.left) / data.names.length;
	// A bar starts at zero, also on a scale that reaches below it.
	const levels = levelsOf(data, ask, Math.min(Math.max(0, frame.low), frame.high));
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) ? [] : [series]));
	const figure = layer.closest("figure");
	const valueHeight = textHeight(layer, "tf-value");
	const group = groupOf(band, on.length, ask.stacked, barMaxOf(figure));
	const thickness = group.size;
	const stackGap = ask.stacked ? stackGapOf(figure) : 0;
	const boxes: Box[] = [];
	const parts: Part[] = [];

	// Patterns have their own contrast, so a part with a pattern gets no edge; with edges, the sides of each box are on whole pixels.
	const inks = (ask.edges?.inks ?? []).map((ink, series) => (ask.patterns?.[series] ? null : ink));
	const snap = inks.some(Boolean) ? ask.snap : undefined;
	const [snapValue, snapAcross] = snap ? (across ? [snap.x, snap.y] : [snap.y, snap.x]) : [(value: number) => value, (value: number) => value];
	const texts: Text[] = [];

	// Numbers side by side get smaller together, down to half, to fit at the ends of their bars; else all are left out.
	const sideBySide = !ask.stacked && on.length > 1;
	const sizes = sideBySide ? on.flatMap((series) => data.values[series].flatMap((value) => (value === null ? [] : [across ? valueHeight : textWidth(written(value, data.formats[series]), layer, "tf-value")]))) : [];
	const fit = sideBySide ? fitOf(sizes, thickness + group.gap / 2, GROUP_LEAST) : 1;

	// Side by side, a bar that is off has no thickness, in the middle of the gap where the bars around it meet.
	const placeOf = (series: number, row: number): number => {
		const start = (across ? frame.top : frame.left) + row * band;
		if (ask.stacked) return start + group.at(0);
		const index = on.filter((other) => other < series).length;
		return start + group.at(index) - (ask.off.has(series) ? (group.at(1) - group.at(0) - thickness) / 2 : 0);
	};

	// In a stack, a part that has another part on it ends a little short, so the two stay apart.
	const covered = (series: number, row: number): boolean =>
		levels.some((level, other) => other !== series && !ask.off.has(other) && level[row].to !== level[row].from && level[row].from === levels[series][row].to);

	data.values.forEach((values, series) =>
		values.forEach((value, row) => {
			const { from, to } = levels[series][row];
			const at = frame.atOf(series);
			const off = ask.off.has(series);
			const place = placeOf(series, row);
			const size = off && !ask.stacked ? 0 : thickness;
			// Side by side, a bar that is off also fades as it sinks; in a stack, a part lies on the one under it.
			const opacity = off && !ask.stacked ? 0 : 1;
			const cut = stackGap && covered(series, row) ? stackGap : 0;
			const pattern = ask.patterns?.[series];
			const style = pattern ? `${inkOf(series)} --tf-pattern: url(#${pattern});` : inkOf(series);
			const box = snapBox(boxOf(across, at, from, to, place, size, cut), across, snapValue, snapAcross);
			boxes.push({ kind: "box", key: `bar|${series}|${row}`, class: "tf-box", style, row, opacity, ...box });
			parts.push(partOf(box, series, row, snapValue(at(from)), snapValue(at(to)), across, opacity));

			// Side by side, each number is at the end of its bar; in a stack, inside its part, if it fits as in the published library.
			const text = written(value ?? 0, data.formats[series]);
			const width = textWidth(text, layer, "tf-value") * (fit || 1);
			const middle = place + size / 2;
			const length = Math.abs(at(to) - at(from));
			// In whole pixels, as the published library measures a text.
			const [wide, high] = [Math.round(width), Math.round(valueHeight)];
			const fits = !ask.stacked || (across ? length >= wide * 1.5 && high <= size : length >= high * 1.6 && wide <= size - 4);
			const shown = value !== null && !off && !ask.empty && fits && fit > 0;
			const [x, y] = ask.stacked ? (across ? [at((from + to) / 2), middle] : [middle, at((from + to) / 2)]) : pastEnd(across, at, to, (value ?? 0) < 0, middle, width, valueHeight * (fit || 1));
			const mark = textMark(`value|${series}|${row}`, row, x, y, text, shown ? 1 : 0, ask.stacked ? insideStyle(series, ask) : "");
			texts.push(fit > 0 && fit < 1 ? { ...mark, fit } : mark);
		})
	);

	// A stack has its total past its end.
	if (ask.stacked) {
		data.names.forEach((_name, row) => {
			const total = Math.max(0, ...on.map((series) => levels[series][row].to));
			const decimals = on.reduce((most, series) => Math.max(most, data.formats[series].decimals), 0);
			const text = written(on.reduce((sum, series) => sum + (data.values[series][row] ?? 0), 0), data.formats[on[0] ?? 0], decimals);
			const [x, y] = pastEnd(across, frame.at, total, total < 0, placeOf(0, row) + thickness / 2, textWidth(text, layer, "tf-value"), valueHeight);
			texts.push(textMark(`total|${row}`, row, x, y, text, ask.empty ? 0 : 1));
		});
	}

	const names = across ? namesBefore(data, ask, band, gutter, layer) : namesUnder(data, ask, band, frame.height, frame.line, layer, frame.left);
	const axes = axesOf(frame, ask, layer, across);
	const places = data.names.map((_name, row) => (across ? frame.top : frame.left) + (row + 0.5) * band);
	const nameTop = frame.height - textHeight(layer, "tf-name");
	const [foot, edge] = across ? [gutter, gutter - NAME_GAP] : [nameTop - NAMES_GAP, nameTop];
	const rowMarks = ask.ticks === false ? [] : rowMarksOf(frame, names, { places, foot, edge, across, opacity: ask.empty ? 0 : 1 });
	// A stack has one outline round the parts that are on, with enough contrast over each of them.
	const stack = ask.stacked ? { outline: outlineOf(ask.edges, on, inks), dividers: ask.edges?.dividers } : {};
	const edges = edgesOf(parts, { across, inks, width: ask.edges?.width ?? 1, ...stack });
	const rule = inks.some(Boolean) && ask.edges?.rule ? ask.edges.rule : "";
	const over = rule ? axes.over.map((mark) => (mark.key === "rule" ? { ...mark, style: `${mark.style} ${rule}`.trim() } : mark)) : axes.over;
	const marks: Mark[] = [...axes.under, ...rowMarks, ...boxes, ...edges, ...over, ...texts, ...axes.texts, ...names];
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	return leaveOut({ width: frame.width, height: frame.height, marks, plot }, (text) => textWidth(text.text, layer, text.class) * (text.fit ?? 1), textHeight(layer, "tf-value") * (fit || 1));
};
