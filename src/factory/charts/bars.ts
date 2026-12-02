// Columns and bars, side by side or stacked: a box per value, its number at its end, and the names of the rows.
import { type Ask, type Data, levelsOf, rowWaits } from "../data";
import { sideways, upright } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { Box, Mark, Scene, Text } from "../scene";
import { inkOf } from "./common";
import { compact, groupSizeOf } from "./compact";
import { barMaxOf, groupOf, stackGapOf } from "./group";
import { edgesOf, type Part } from "./edges";
import { boxOf, outlineOf, partOf, snapBox } from "./bar-boxes";
import { barNumber, fitInside, type NumberAsk, sideBySideFit, totalsOf, widestOf } from "./bar-numbers";
import { AUTO } from "../values/pick";
import { sizeImportance } from "../values/importance";
import { stackNumbers } from "../values/stack";
import { overHeadroom, overLines } from "./over-lines";
import { overColumns, placesOverColumns } from "./over-columns";
import { rowsAndAxes, sceneIn } from "./rows-and-axes";

export const barScene = (table: Data, ask: Ask, layer: Element, across: boolean): Scene => {
	const data = compact(table, ask, groupSizeOf(table.names.length, table.series.length, across ? null : ask.width));
	const gutter = across ? data.names.reduce((widest, name) => Math.max(widest, textWidth(name, layer, "tablechart-name")), 0) + 12 : 0;
	const height = textHeight(layer, "tablechart-value");

	// A line over the columns has its numbers above its points, with room for them above the plot.
	const headroom = ask.lines?.size ? { headroom: overHeadroom(height) } : {};
	const frame = across ? sideways(data, ask, layer, gutter) : upright(data, { ...ask, ...headroom }, layer);
	const band = (across ? frame.bottom - frame.top : frame.right - frame.left) / data.names.length;

	// A bar starts at zero, also on a scale that reaches below it.
	const floor = Math.min(Math.max(0, frame.low), frame.high);
	const levels = levelsOf(data, ask, floor);
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) || ask.lines?.has(series) ? [] : [series]));
	const figure = layer.closest("figure");
	const group = groupOf(band, on.length, ask.stacked, barMaxOf(figure));
	const thickness = group.size;
	const stackGap = ask.stacked ? stackGapOf(figure) : 0;

	// Patterns have their own contrast, so a part with a pattern gets no edge. The sides of each box are on whole pixels, sharp and with even gaps.
	const inks = (ask.edges?.inks ?? []).map((ink, series) => (ask.patterns?.[series] ? null : ink));
	const identity = (value: number) => value;
	const [snapValue, snapAcross] = ask.snap ? (across ? [ask.snap.x, ask.snap.y] : [ask.snap.y, ask.snap.x]) : [identity, identity];

	// Under a line, the numbers of the columns go inside them, as in the published library, unless one is wider than its column.
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	const lines = overLines(data, ask, { xs, atOf: frame.atOf, floor, baseline: frame.at(floor), numberHeight: height }, layer);
	const lined = !!ask.lines?.size && !across;
	const fit = !ask.stacked && on.length > 1 ? sideBySideFit(data, on, layer, across, height, thickness + group.gap / 2) : 1;
	const inside = lined && !ask.stacked && ask.labels !== "outside" && fitInside(data, on, layer, thickness);
	const pick = ask.pick ?? AUTO;
	const shows = ask.stacked ? stackNumbers(data, on, pick.stack) : { parts: () => pick.stack !== "none", totals: false };
	const important = data.values.map((values) => (pick.mode === "all" ? null : sizeImportance(values, !!ask.ordered, data.pinned)));
	const within = ask.labels === "inside";
	const numbers: NumberAsk = { within, widest: within ? widestOf(data, on, layer) * (fit || 1) : 0, shows, important, data, ask, layer, across, height, fit, inside, underLine: lined };

	// Side by side, a bar that is off has no thickness, in the middle of the gap where the bars around it meet.
	const placeOf = (series: number, row: number): number => {
		const start = (across ? frame.top : frame.left) + row * band;
		if (ask.stacked) return start + group.at(0);
		if (!on.length) return start + band / 2;
		const index = on.filter((other) => other < series).length;
		return start + group.at(index) - (ask.off.has(series) ? (group.at(1) - group.at(0) - thickness) / 2 : 0);
	};

	// In a stack, a part that has another part on it ends a little short, so the two stay apart.
	const covered = (series: number, row: number): boolean =>
		levels.some((level, other) => other !== series && !ask.off.has(other) && level[row].to !== level[row].from && level[row].from === levels[series][row].to);

	const boxes: Box[] = [];
	const parts: Part[] = [];
	const texts: Text[] = [];

	data.values.forEach((values, series) =>
		values.forEach((value, row) => {
			if (ask.lines?.has(series)) return;
			const { from, to } = levels[series][row];
			const at = frame.atOf(series);
			const place = placeOf(series, row);

			// Side by side, a bar that is off sinks and fades; in a stack, a part lies on the one under it.
			const gone = ask.off.has(series) && !ask.stacked;
			const size = gone ? 0 : thickness;
			const cut = stackGap && covered(series, row) ? stackGap : 0;
			const pattern = ask.patterns?.[series];
			const style = pattern ? `${inkOf(series)} --_pattern: url(#${pattern});` : inkOf(series);
			const box = snapBox(boxOf(across, at, from, to, place, size, cut), across, snapValue, snapAcross);
			boxes.push({ kind: "box", key: `bar|${series}|${row}`, class: "tablechart-bar", style, row, source: { series, row }, opacity: gone ? 0 : 1, ...box });

			// Before the build, or the step of its row, no edge shows, also not the end line of a flat stack; it comes as its part grows.
			const waits = ask.empty || rowWaits(ask, data.series.length, row);
			parts.push(partOf(box, series, row, snapValue(at(from)), snapValue(at(to)), across, waits || gone ? 0 : 1));
			texts.push(barNumber(numbers, { series, row, value, from, to, at, box, middle: place + size / 2, size }));
		})
	);

	if (ask.stacked) texts.push(...totalsOf(numbers, { on, levels, at: frame.at, middleOf: (row) => placeOf(0, row) + thickness / 2 }));

	const { axes, names, rowMarks } = rowsAndAxes(frame, data, ask, layer, { across, band, gutter });

	// A stack has one outline round the parts that are on, with enough contrast over each of them.
	const stack = ask.stacked ? { outline: outlineOf(ask.edges, on, inks), fills: ask.edges?.fills } : {};
	const edges = edgesOf(parts, { across, inks, width: ask.edges?.width ?? 1, ...stack });
	const rule = inks.some(Boolean) && ask.edges?.rule ? ask.edges.rule : "";
	const over = rule ? axes.over.map((mark) => (mark.key === "rule" ? { ...mark, style: `${mark.style} ${rule}`.trim() } : mark)) : axes.over;

	// A number of a line over the columns takes its other side only inside one column or clear of them.
	const columns = boxes.flatMap((box) => (box.opacity > 0 && box.height > 0 ? [{ ...box, series: box.source?.series ?? 0, row: box.row }] : []));
	const size = (text: Text): [number, number] => [textWidth(text.text, layer, text.class), height];
	const lineTexts = lined ? placesOverColumns(lines.texts, columns, size) : lines.texts;

	const marks: Mark[] = [...axes.under, ...rowMarks, ...boxes, ...edges, ...over, ...lines.halos, ...lines.lines, ...texts, ...lineTexts, ...axes.texts, ...names];
	const widthOf = (text: Text) => textWidth(text.text, layer, text.class) * (text.fit ?? 1);
	const scene = sceneIn(frame, marks, { widthOf, line: height * (fit || 1), overColumns: lined, lines: lines.paths, whole: ask.whole });
	if (!lined) return scene;

	// Once placed, a number of a line over the columns gets the colour of the numbers inside the column it is in, or a halo.
	const ofLines = new Set(lines.texts.map((text) => text.key));
	const placed = new Map(overColumns(scene.marks.filter((mark): mark is Text => ofLines.has(mark.key)), columns, ask.overInks, ask.halos ?? true, size).map((text) => [text.key, text]));
	return { ...scene, marks: scene.marks.map((mark) => placed.get(mark.key) ?? mark) };
};
