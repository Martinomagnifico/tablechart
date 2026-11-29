// Lines and areas, side by side or stacked: per series an area, a line along its top, a point per row and its number.
import { markerOf } from "../../js/draw/markers";
import { type Ask, type Data, levelsOf } from "../data";
import { upright } from "../frame";
import type { Mark, Point, Run, Scene, Text } from "../scene";
import { inkOf, namesUnder, numberText, textMark } from "./common";

// The radius of a point, in pixels.
const POINT = 4;

export const lineScene = (data: Data, ask: Ask, layer: Element, area: boolean): Scene => {
	const frame = upright(data, ask, layer);
	const band = frame.width / data.names.length;
	const xs = data.names.map((_name, row) => (row + 0.5) * band);
	const levels = levelsOf(data, ask, frame.low);
	const areas: Run[] = [];
	const lines: Run[] = [];
	const points: Point[] = [];
	const texts: Text[] = [];

	data.values.forEach((values, series) => {
		const off = ask.off.has(series);
		const style = inkOf(series);

		// Side by side, a series that is off fades where it is; in a stack, it lies on the one under it.
		const stay = off && !ask.stacked;

		const gaps = values.map((value) => !ask.stacked && value === null);
		const tops = levels[series].map(({ to }) => frame.at(to));
		const bottoms = levels[series].map(({ from }) => frame.at(from));
		const run = { kind: "run" as const, row: 0, xs, tops, gaps, smooth: ask.smooth, style, stay };

		if (area) areas.push({ ...run, key: `area|${series}`, class: "tf-area", bottoms, opacity: off && !ask.stacked ? 0 : 1 });
		lines.push({ ...run, key: `line|${series}`, class: "tf-line", bottoms: null, opacity: off ? 0 : 1 });

		const marker = markerOf(data.series, series);

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty;
			const shape = marker.shape === "none" ? "circle" : marker.shape;
			const opacity = shown && marker.shape !== "none" ? 1 : 0;
			points.push({ kind: "point", key: `point|${series}|${row}`, class: marker.open ? "tf-point tf-open" : "tf-point", style, row, x: xs[row], y: tops[row], shape, open: marker.open, size: POINT, opacity, stay });

			// Side by side, each point has its number above it; in a stack, the numbers would say the same as the gaps.
			if (!ask.stacked) texts.push({ ...textMark(`value|${series}|${row}`, row, xs[row], tops[row] - frame.line * 0.8, numberText(value ?? 0), shown ? 1 : 0), stay });
		});
	});

	const marks: Mark[] = [...areas, ...lines, ...points, ...texts, ...namesUnder(data, ask, band, frame.height, frame.line)];
	return { width: frame.width, height: frame.height, marks };
};
