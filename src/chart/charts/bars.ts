// Columns and bars, side by side or stacked: a box per value, its number at its end, and the names of the rows.
import { type Ask, type Data, levelsOf, rowWaits } from "../data";
import { barRowHeight, sideways, upright } from "../frame";
import { textHeight, textWidth } from "../measure";
import { type Box, isInside, type Mark, type Scene, type Text } from "../scene";
import type { Box as Collision } from "../layout/collision";
import { clearFit } from "../place/clear-fit";
import { boxAt, SMALL_GAP } from "../place/fit";
import { besideOf, inkOf, SERIES_IN_CSS, tallestBeside } from "./common";
import { compact, groupSizeOf } from "./compact";
import { slotsOf } from "../row-groups";
import { barValueFit, squeezeFill } from "./bar-fit";
import { groupOf } from "./group";
import { PLAIN_CSS } from "../css-settings";
import { inkCss } from "../render/draw";
import { bordersOf, type Part } from "./borders";
import { boxOf, outlineOf, partOf, snapBox } from "./bar-boxes";
import { barNumber, type Cell, fitInside, type NumberAsk, totalsOf, VALUE_GAP, widestOf } from "./bar-numbers";
import { AUTO } from "../values/pick";
import { sizeImportance } from "../values/importance";
import { stackNumbers } from "../values/stack";
import { overHeadroom, overLines } from "./over-lines";
import { overColumns, placesOverColumns } from "./over-columns";
import { rowsAndAxes, sceneIn } from "./rows-and-axes";

// The share of the height of a line of text that its digits take, with a little room.
const DIGITS = 0.7;

// The round corners of a bar by the side of its base, in the order of `inset()`: top left, top right, bottom right, bottom left.
const CORNERS = { bottom: [1, 1, 0, 0], top: [0, 0, 1, 1], left: [0, 1, 1, 0], right: [1, 0, 0, 1] } as const;
const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;

export const barScene = (table: Data, ask: Ask, layer: Element, across: boolean): Scene => {
	// Bars get no more groups than columns would in the same width, so a long table does not make a chart thousands of pixels high.
	const data = compact(table, ask, groupSizeOf(table.names.length, table.series.length, ask.width));
	const beside = across ? besideOf(data, ask.width, layer, ask.css) : null;
	const gutter = beside?.gutter ?? 0;
	const height = textHeight(layer, "tablechart-value");

	// Room above the plot for the number of the highest column, in its own size; more for the numbers of a line over the columns.
	const headroom = { headroom: ask.lines?.size ? overHeadroom(height) : height + VALUE_GAP };
	const tallest = beside ? tallestBeside(data, beside, layer) : 0;
	const frame = across ? sideways(data, ask, layer, gutter, tallest) : upright(data, { ...ask, ...headroom }, layer);
	const slots = slotsOf(data.names.length, ask.hidden);
	const band = (across ? frame.bottom - frame.top : frame.right - frame.left) / slots.count;

	// A bar starts at zero, also on a scale that reaches below it.
	const floor = Math.min(Math.max(0, frame.low), frame.high);
	const levels = levelsOf(data, ask, floor);
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) || ask.lines?.has(series) ? [] : [series]));
	const css = ask.css ?? PLAIN_CSS;
	// Under a ceiling or in a box it fills, bars tighten gaps (`barfill` -> 0.85) before thinning.
	const squeezed = across && (css.fill !== undefined || css.ceiling !== undefined);
	const barsCount = data.grouped ? 1 : on.length;
	const naturalBand = squeezed ? barRowHeight(data, ask, layer, tallest) : band;
	const fill = squeezed ? squeezeFill(band, naturalBand, ask.stacked ? 1 : barsCount, ask.barFill) : { single: ask.barFill, group: undefined };
	// With colours by group, a row has one bar; a stack has gaps in the colour behind the chart.
	const group = groupOf(band, barsCount, ask.stacked, css.barMax, fill.single, fill.group);
	const thickness = group.size;
	const stackGap = ask.stacked ? css.stackGap : 0;

	// Patterns have their own contrast, so a part with a pattern gets no border. The sides of each box are on whole pixels, sharp and with even gaps.
	const inks = (ask.borders?.inks ?? []).map((ink, series) => (ask.patterns?.[series] ? null : ink));
	const identity = (value: number) => value;
	const [snapValue, snapAcross] = ask.snap ? (across ? [ask.snap.x, ask.snap.y] : [ask.snap.y, ask.snap.x]) : [identity, identity];

	// Under a line, the numbers of the columns go inside them, as in the published library, unless one is wider than its column.
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	const lines = overLines(data, ask, { xs, atOf: frame.atOf, floor, bottom: frame.bottom, numberHeight: height }, layer);
	const lined = !!ask.lines?.size && !across;
	const inside = lined && !ask.stacked && ask.labels !== "outside" && fitInside(data, on, layer, thickness);
	const pick = ask.pick ?? AUTO;
	const shows = ask.stacked ? stackNumbers(data, on, pick.stack) : { parts: () => pick.stack !== "none", totals: false };
	// With colours by group, the rows of all groups count together.
	const perRow = data.grouped ? data.names.map((_name, row) => data.values.find((values) => values[row] !== null)?.[row] ?? null) : null;
	const important = data.values.map((values) => (pick.mode === "all" ? null : sizeImportance(perRow ?? values, !!ask.ordered, data.pinned)));
	// On a waterfall, inside where they fit, unless asked for outside.
	const within = ask.labels === "inside" || (!!data.waterfall && ask.labels !== "outside");
	const numbersAt = (fit: number): NumberAsk => ({ within, widest: within ? widestOf(data, on, layer) * fit : 0, shows, important, data, ask, layer, across, height, fit, inside, underLine: lined, cut: frame.cut });

	// Side by side, a bar that is off has no thickness, in the middle of the gap where the bars around it meet.
	const placeOf = (series: number, row: number): number => {
		const start = (across ? frame.top : frame.left) + slots.at(row) * band;
		if (data.grouped) return start + (slots.isOn(row) ? group.at(0) : 0);
		if (!on.length) return start + band / 2;
		if (ask.stacked) return start + group.at(0);
		const index = on.filter((other) => other < series).length;
		return start + group.at(index) - (ask.off.has(series) ? (group.at(1) - group.at(0) - thickness) / 2 : 0);
	};

	// In a stack, a part that has another part on it ends a little short, so the two stay apart; on the baseline the zero line divides them.
	const covered = (series: number, row: number): boolean => {
		const edge = levels[series][row].to;
		return edge !== floor && levels.some((level, other) => other !== series && !ask.off.has(other) && level[row].to !== level[row].from && level[row].from === edge);
	};

	// A rounded end on the end that shows the value: of each bar, or of the outer part of a stack.
	const radius = css.barRadius;
	// On a waterfall, a step off the baseline is round on every side; a side on the baseline stays square.
	const stepRadius = css.waterfallRadius ?? radius;
	const flat = data.waterfall ? levelsOf(data, { ...ask, waiting: undefined, empty: false }, floor) : levels;
	const isOuter = (series: number, row: number): boolean => {
		if (!ask.stacked) return true;
		const { from, to } = levels[series][row];
		const way = Math.sign(to - from);
		return !!way && !on.some((other) => other > series && Math.sign(levels[other][row].to - levels[other][row].from) === way);
	};

	const boxes: Box[] = [];
	const parts: Part[] = [];
	const cells: Cell[] = [];

	data.values.forEach((values, series) =>
		values.forEach((value, row) => {
			if (ask.lines?.has(series) || (data.grouped && value === null)) return;
			const { from, to } = levels[series][row];
			const at = frame.atOf(series);
			const place = placeOf(series, row);

			// Side by side, a bar that is off sinks and fades; in a stack, a part lies on the one under it, and the last part goes as a bar.
			const gone = ask.off.has(series) && (!ask.stacked || !on.length);
			const size = gone ? 0 : thickness;
			const cut = stackGap && covered(series, row) ? stackGap : 0;
			const pattern = ask.patterns?.[series];
			const box = snapBox(boxOf(across, at, from, to, place, size, cut), across, snapValue, snapAcross);
			const grows = across ? at(to) >= at(from) : at(to) <= at(from);
			const growsFrom = across ? (grows ? "left" : "right") : grows ? "bottom" : "top";
			const final = flat[series][row];
			const floats = !!data.waterfall && final.from !== floor && final.to !== floor;
			const base = data.waterfall && final.from !== floor && final.to === floor ? OPPOSITE[growsFrom] : growsFrom;
			const corner = floats ? stepRadius : radius;
			const corners = floats ? [1, 1, 1, 1] : CORNERS[base];
			// A rounded bar side by side has its border as its own stroke, cut off at the corners of its end, so it is as thick there.
			const stroked = (radius || stepRadius) && !ask.stacked && inks[series] ? ` --_stroke: ${inkCss(inks[series] as number[])}; --_corners: ${corners.map((on) => (on ? `${corner}px` : "0")).join(" ")};` : "";
			// tablechart.css takes the pattern of a series from the drawing (`--_pattern-n`); a later series has it inline.
			const own = pattern && series >= SERIES_IN_CSS ? ` --_pattern: url(#${pattern});` : "";
			const style = `${inkOf(series)}${own}${stroked}`;
			// Every part of a rounded chart is a path, so a part that becomes the end of its stack keeps its element.
			const round = radius || stepRadius ? { radius: isOuter(series, row) ? corner : 0, base, ...(floats ? { floats } : {}) } : {};
			boxes.push({ kind: "box", key: `bar|${series}|${row}`, class: "tablechart-bar", style, row, source: { series, row }, opacity: gone ? 0 : 1, ...box, ...round });

			// Before the build, or the step of its row, no border shows, also not the end line of a flat stack; it comes as its part grows.
			const waits = ask.empty || rowWaits(ask, data.series.length, row);
			parts.push({ ...partOf(box, series, row, snapValue(at(from)), snapValue(at(to)), across, waits || gone ? 0 : 1), floats: (data.waterfall || !!data.stack) && from !== floor });
			cells.push({ series, row, value, from, to, at, box, middle: place + size / 2, size });
		})
	);

	const widthOf = (text: Text) => textWidth(text.text, layer, text.class) * (text.fit ?? 1);

	// Side by side, as they are once every step is taken, so the numbers have one size at every step.
	const whole = ask.waiting || ask.empty ? levelsOf(data, { ...ask, waiting: undefined, empty: false }, floor) : levels;

	const boxesAt = (size: number): Collision[] => {
		const full = { ...numbersAt(size), ask: { ...ask, waiting: undefined, empty: false } };
		const placed = cells.map((cell) => barNumber(full, { ...cell, from: whole[cell.series][cell.row].from, to: whole[cell.series][cell.row].to }));
		return placed.flatMap((text) => (text.opacity && !isInside(text) ? [boxAt(text.x, text.y, widthOf(text) + SMALL_GAP, height * size)] : []));
	};

	const bars = cells.flatMap(({ series, row, at, size, middle }): Collision[] => {
		const [start, end] = [at(whole[series][row].from), at(whole[series][row].to)];
		const [low, length] = [Math.min(start, end), Math.abs(end - start)];
		if (!size || !length) return [];
		return [across ? [low, middle - size / 2, length, size] : [middle - size / 2, low, size, length]];
	});

	// Numbers of several series get smaller together where they would touch; if that is not enough, the most important ones show. Under
	// a line they have the size of its numbers. Squeezed bars also scale numbers down to half size before dropping less important ones.
	const several = !ask.stacked && on.length > 1;
	const rowFit = squeezed ? barValueFit(band, ask.stacked ? 1 : barsCount, height) : 1;
	const clear = several && !lined ? clearFit(boxesAt, bars, [0, 0, frame.width, frame.height]) : 1;
	const fit = clear === null ? rowFit : Math.min(clear, rowFit);
	const rowRoom = ask.stacked || barsCount <= 1 ? band : band / barsCount;
	const numbers = numbersAt(fit);
	const texts = cells.map((cell) => barNumber(numbers, cell));

	if (ask.stacked) texts.push(...totalsOf(numbers, { on, levels, at: frame.at, middleOf: (row) => placeOf(0, row) + (on.length ? thickness / 2 : 0) }));

	const { axes, names, rowMarks } = rowsAndAxes(frame, data, ask, layer, { across, band, gutter, beside: beside ?? undefined });

	// A stack has one outline round the parts that are on, with enough contrast over each of them.
	const outlined = on.length ? on : data.series.flatMap((_one, series) => (ask.lines?.has(series) ? [] : [series]));
	const stack = ask.stacked ? { outline: outlineOf(ask.borders, outlined, inks), fills: ask.borders?.fills } : {};
	const borders = bordersOf((radius || stepRadius) && !ask.stacked ? [] : parts, { across, inks, width: ask.borders?.width ?? 1, ...stack });
	const rule = inks.some(Boolean) && ask.borders?.rule ? ask.borders.rule : "";
	const over = rule ? axes.over.map((mark) => (mark.key === "rule" ? { ...mark, style: `${mark.style} ${rule}`.trim() } : mark)) : axes.over;

	// A number of a line over the columns takes its other side only inside one column or clear of them.
	const columns = boxes.flatMap((box) => (box.opacity > 0 && box.height > 0 ? [{ ...box, series: box.source?.series ?? 0, row: box.row }] : []));
	const size = (text: Text): [number, number] => [textWidth(text.text, layer, text.class), height];
	const lineTexts = lined ? placesOverColumns(lines.texts, columns, groupOf(band, data.series.length - (ask.lines?.size ?? 0), ask.stacked, css.barMax, ask.barFill).size, size) : lines.texts;

	const marks: Mark[] = [...axes.under, ...rowMarks, ...boxes, ...borders, ...over, ...lines.halos, ...lines.lines, ...texts, ...lineTexts, ...axes.texts, ...names];
	const scene = sceneIn(frame, marks, { widthOf, line: height * fit, inOrder: clear === null || (squeezed && height * fit > rowRoom), overColumns: lined, lines: lines.paths, whole: ask.whole });
	if (!lined) return scene;

	// Once placed, a number of a line over the columns gets the colour of the numbers inside the column it is in, or a halo.
	const ofLines = new Set(lines.texts.map((text) => text.key));
	// By its digits, not its line height, so half a pixel of snapping does not decide it differently per browser.
	const digits = (text: Text): [number, number] => [textWidth(text.text, layer, text.class), height * DIGITS];
	const placed = new Map(overColumns(scene.marks.filter((mark): mark is Text => ofLines.has(mark.key)), columns, ask.overInks, ask.halos ?? true, digits).map((text) => [text.key, text]));
	return { ...scene, marks: scene.marks.map((mark) => placed.get(mark.key) ?? mark) };
};
