// Lines and areas, side by side or stacked: per series an area, a line along its top, a point per row and its number.
import { markerOf } from "../../js/draw/markers";
import { cssLength } from "../../js/shared/settings";
import { type Ask, type Data, levelsOf } from "../data";
import { textHeight, textWidth, upright } from "../frame";
import { leaveOut, POINTS_APART } from "../fit";
import type { Mark, Point, Run, Scene, Text } from "../scene";
import { inkOf, namesUnder, textMark } from "./common";
import { axesOf } from "./axes";
import { written } from "../format";
import { compactRuns, lineGroupSizeOf } from "./compact";

// The width of a point without its 2px stroke, in pixels, as in the published library: `--tablechart-marker-size`, as on a scatter chart.
const POINT = "6px";

/** The radius of a point. */
const radiusOf = (layer: Element): number => {
	const figure = layer.closest("figure");
	return (figure instanceof HTMLElement ? (cssLength(figure, 1, "--tablechart-marker-size", POINT) ?? 6) : 6) / 2;
};

export const lineScene = (table: Data, ask: Ask, layer: Element, area: boolean): Scene => {
	const data = compactRuns(table, ask, lineGroupSizeOf(table.names.length, ask.width));
	const frame = upright(data, ask, layer);
	const band = (frame.right - frame.left) / data.names.length;
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	// Each series rests on the baseline: at zero, or at the foot of a scale without zero, of its own axis.
	const baseOf = (low: number, high: number) => Math.min(Math.max(0, low), high);
	const levels = levelsOf(data, ask, (series) => (frame.second && frame.atOf(series) === frame.second.at ? baseOf(frame.second.low, frame.second.high) : baseOf(frame.low, frame.high)));
	const areas: Run[] = [];
	const lines: Run[] = [];
	const points: Point[] = [];
	const texts: Text[] = [];

	// Rows too close together for their points have none; the room counts half the stroke too. A larger point lifts its number.
	const radius = radiusOf(layer);
	const roomy = band >= (radius + 1) * POINTS_APART;
	const above = frame.line * 0.8 + radius - 3;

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
			points.push({ kind: "point", key: `point|${series}|${row}`, class: marker.open ? "tf-point tf-open" : "tf-point", style, row, x: xs[row], y: tops[row], shape, open: marker.open, size: radius, opacity, stay });

			// Side by side, a point has its number above it if there is room for points; in a stack, the gaps say the same.
			if (!ask.stacked) texts.push({ ...textMark(`value|${series}|${row}`, row, xs[row], tops[row] - above, written(value ?? 0, data.formats[series]), shown && roomy ? 1 : 0), stay });
		});
	});

	const axes = axesOf(frame, ask, layer, false);
	const names = namesUnder(data, ask, band, frame.height, frame.line, layer, frame.left);
	const marks: Mark[] = [...axes.under, ...areas, ...lines, ...axes.over, ...points, ...texts, ...axes.texts, ...names];
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	return leaveOut({ width: frame.width, height: frame.height, marks, plot }, (text) => textWidth(text.text, layer, text.class), textHeight(layer, "tf-value"));
};
