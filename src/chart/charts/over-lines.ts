// A series with `data-chart="line"` over columns: its line, points and numbers in the bands of the columns, on the same scale,
// with a halo in the background colour behind the line and its points, as in the published library.
import { valueClassOf, valueHeightOf } from "../value-class";
import { markerOf } from "../draw/markers";
import { type Ask, type Data, levelsOf } from "../data";
import { written } from "../format";
import type { LinePath } from "../place/obstacles";
import type { Mark, Text } from "../scene";
import { textWidth } from "../measure";
import { inkOf } from "./common";
import { drawnLine } from "./line-shape";
import { flattened, levelsIn } from "./flat";
import { type LineLook, lineOf, NUMBER_GAP, pointNumberOf, pointOf, radiusOf, revealOf, turnAt } from "./line-marks";
import type { Side } from "./line-numbers";
import { AUTO } from "../values/pick";
import { lineImportance } from "../values/importance";

export interface OverAsk {
	/** The middle of each band, and the place of a value on the scale of a series. */
	xs: number[];
	atOf: (series: number) => (value: number) => number;

	/** Where a line rests before the build, and the foot of the plot, which a number under a point stays above. */
	floor: number;
	bottom: number;
	numberHeight: number;
}

export interface OverMarks {
	/** The halos go under every line, so a line still reaches its point. */
	halos: Mark[];
	lines: Mark[];
	texts: Text[];

	/** Where each line that is on goes, for the numbers inside the columns. */
	paths: LinePath[];
}

/** The room above the plot for a number over the highest point, as on a line chart. */
export const overHeadroom = (numberHeight: number): number => numberHeight * 1.6 + 6;

export const overLines = (data: Data, ask: Ask, over: OverAsk, layer: Element): OverMarks => {
	const marks: OverMarks = { halos: [], lines: [], texts: [], paths: [] };
	const series = [...(ask.lines ?? [])];
	if (!series.length) return marks;

	const radius = radiusOf(ask);
	const gap = NUMBER_GAP + radius - 3;

	// Before the build a line is at its place, not shown yet, and sweeps in as its columns grow.
	const levels = levelsOf(data, { ...ask, empty: false, stacked: false, lines: undefined, waiting: undefined }, over.floor);
	const halos = ask.lineHalos ?? { line: true, point: true };

	for (const one of series) {
		const off = ask.off.has(one);
		const values = data.values[one];
		const pick = ask.pick ?? AUTO;
		const keys = lineImportance(values, pick.keys, data.pinned);
		const tops = levels[one].map(({ to }) => over.atOf(one)(to));
		const reveal = ask.empty ? 0 : revealOf(values.length, (row) => !!ask.waiting?.(one, row), ask.flat);
		const look: LineLook = { series: one, xs: over.xs, tops, gaps: values.map((value) => value === null), smooth: ask.smooth, style: inkOf(one), stay: off, reveal };
		const band = over.xs.length > 1 ? over.xs[1] - over.xs[0] : over.xs[0] * 2;
		const curve = lineOf(look, data.series[one].line, off ? 0 : 1);
		const line = ask.flat ? flattened(curve, band) : curve;
		const runs = ask.flat ? levelsIn(values) : null;
		const centres = runs ? runs.map(([first, last]) => (over.xs[first] + over.xs[last]) / 2) : over.xs;

		const drawn = drawnLine(ask.flat ? { ...line, series: one } : look, ask.smooth && !ask.flat);
		if (!off && !ask.empty) marks.paths.push(...drawn);
		marks.halos.push({ ...line, key: `halo|${one}`, class: "tablechart-halo", data: { kind: "line" }, style: look.style, opacity: off || !halos.line ? 0 : 1 });
		marks.lines.push(line);

		// The first line has the first marker, as on a line chart.
		const marker = markerOf(series.map((index) => data.series[index]), series.indexOf(one));

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty && !ask.waiting?.(one, row);
			const point = pointOf(look, row, marker, radius, shown && !ask.flat && (pick.mode !== "set" || keys.has(row)) ? 1 : 0);
			marks.halos.push({ ...point, key: `point-halo|${one}|${row}`, class: "tablechart-halo", data: { kind: "point" }, opacity: halos.point ? point.opacity : 0 });
			marks.lines.push(point);

			// Its number above its point, or below it where that is taken, as on a line chart with several lines; before the numbers inside the columns.
			const sides: Side[] = (value ?? 0) < 0 ? ["below", "above"] : ["above", "below"];
			const text = written(value ?? 0, data.formats[one]);
			const turn = turnAt(values, row);
			const number = { text, sides, gap, width: textWidth(text, layer, valueClassOf(data, row)), height: data.classes[row]?.length ? valueHeightOf(data, row, layer) : over.numberHeight, opacity: shown && (pick.mode !== "set" || keys.has(row)) && (!runs || runs[row][0] === row) ? 1 : 0, turn, drawn, lowest: over.bottom };
			marks.texts.push({ ...pointNumberOf({ ...look, xs: centres }, row, number), ...(runs ? { until: runs[row][1] } : {}), rank: turn ? 0.5 : 1, importance: pick.mode === "all" ? undefined : (keys.get(row) ?? null) });
		});
	}

	return marks;
};
