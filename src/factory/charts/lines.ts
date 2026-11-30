// Lines and areas, side by side or stacked: per series an area, a line along its top, a point per row and its number.
import { markerOf } from "../../js/draw/markers";
import { type Ask, type Data, levelsOf } from "../data";
import { textHeight, textWidth, upright } from "../frame";
import { leaveOut, POINTS_APART } from "../fit";
import type { Mark, Point, Run, Scene, Text } from "../scene";
import { inkOf, namesUnder, textMark } from "./common";
import { axesOf } from "./axes";
import { written } from "../format";
import { compactRuns, lineGroupSizeOf } from "./compact";

// The radius of a point, in pixels.
const POINT = 4;

export const lineScene = (table: Data, ask: Ask, layer: Element, area: boolean): Scene => {
	const data = compactRuns(table, ask, lineGroupSizeOf(table.names.length, ask.width));
	const frame = upright(data, ask, layer);
	const band = (frame.right - frame.left) / data.names.length;
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	// Each series rests at the foot of its own axis.
	const levels = levelsOf(data, ask, (series) => (frame.second && frame.atOf(series) === frame.second.at ? frame.second.low : frame.low));
	const areas: Run[] = [];
	const lines: Run[] = [];
	const points: Point[] = [];
	const texts: Text[] = [];

	// Rows too close together for their points have none.
	const roomy = band >= POINT * POINTS_APART;

	data.values.forEach((values, series) => {
		const off = ask.off.has(series);
		const style = inkOf(series);

		// Side by side, a series that is off fades where it is; in a stack, it lies on the one under it.
		const stay = off && !ask.stacked;

		const gaps = values.map((value) => !ask.stacked && value === null);
		const at = frame.atOf(series);
		const tops = levels[series].map(({ to }) => at(to));
		const bottoms = levels[series].map(({ from }) => at(from));
		const run = { kind: "run" as const, row: 0, xs, tops, gaps, smooth: ask.smooth, style, stay };

		if (area) areas.push({ ...run, key: `area|${series}`, class: "tf-area", bottoms, opacity: off && !ask.stacked ? 0 : 1 });
		lines.push({ ...run, key: `line|${series}`, class: "tf-line", bottoms: null, opacity: off ? 0 : 1 });

		const marker = markerOf(data.series, series);

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty;
			const shape = marker.shape === "none" ? "circle" : marker.shape;
			const opacity = shown && roomy && marker.shape !== "none" ? 1 : 0;
			points.push({ kind: "point", key: `point|${series}|${row}`, class: marker.open ? "tf-point tf-open" : "tf-point", style, row, x: xs[row], y: tops[row], shape, open: marker.open, size: POINT, opacity, stay });

			// Side by side, a point has its number above it if there is room for points; in a stack, the gaps say the same.
			if (!ask.stacked) texts.push({ ...textMark(`value|${series}|${row}`, row, xs[row], tops[row] - frame.line * 0.8, written(value ?? 0, data.formats[series]), shown && roomy ? 1 : 0), stay });
		});
	});

	const axes = axesOf(frame, ask, layer, false);
	const names = namesUnder(data, ask, band, frame.height, frame.line, layer, frame.left);
	const marks: Mark[] = [...axes.under, ...areas, ...lines, ...axes.over, ...points, ...texts, ...axes.texts, ...names];
	return leaveOut({ width: frame.width, height: frame.height, marks }, (text) => textWidth(text.text, layer, text.class), textHeight(layer, "tf-value"));
};
