// The lines and areas of a polar chart: round the middle through a value per category, closed where there is no gap.
import { type Ask, type Data, levelsOf } from "../../data";
import { markerOf } from "../../draw/markers";
import type { Point, Run } from "../../scene";
import { inkOf } from "../common";
import { type LineLook, lineOf, pointOf, radiusOf, revealOf } from "../line-marks";
import { type Circle, placeAt } from "./circle";

// Markers need this many times their radius between two categories on the outer ring, else they are left out.
const POINTS_APART = 3;

export const polarLines = (data: Data, ask: Ask, circle: Circle, area: boolean): (Run | Point)[] => {
	// A series that comes on a step as a whole rests in the middle until then, and rises from there.
	const risesAt = (series: number) => !!ask.grows && data.names.every((_name, row) => !!ask.waiting?.(series, row));
	const levels = levelsOf(data, { ...ask, waiting: (series) => risesAt(series) });
	const polar = { cx: circle.cx, cy: circle.cy };
	const pointRadius = radiusOf(ask);
	const roomy = circle.band * circle.radius >= (pointRadius + 1) * POINTS_APART;
	const areas: Run[] = [];
	const lines: Run[] = [];
	const points: Point[] = [];

	data.values.forEach((values, series) => {
		const off = ask.off.has(series);
		const stay = off && !ask.stacked;
		const style = inkOf(series);
		const gaps = values.map((value) => !ask.stacked && value === null);
		const tops = levels[series].map(({ to }) => circle.radiusOf(to));
		const reveal = risesAt(series) ? undefined : revealOf(values.length, (row) => !!ask.waiting?.(series, row));
		const look: LineLook = { series, xs: circle.angles, tops, gaps, smooth: ask.smooth, style, stay, reveal };
		// Before its build or step, a series is a dot in the middle, so it is not shown.
		const unseen = !!ask.empty || risesAt(series);
		const line: Run = { ...lineOf(look, data.series[series].line, off || unseen ? 0 : 1), polar };
		const marker = markerOf(data.series, series);

		if (area) areas.push({ ...line, key: `area|${series}`, class: "tablechart-area", data: undefined, bottoms: levels[series].map(({ from }) => circle.radiusOf(from)), gaps: values.map(() => false), reveal: undefined, opacity: stay || unseen ? 0 : 1 });
		lines.push(line);

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty && !ask.waiting?.(series, row) && roomy;
			const [x, y] = placeAt(circle, circle.angles[row], tops[row]);
			points.push({ ...pointOf({ ...look, xs: [], tops: [] }, row, marker, pointRadius, shown ? 1 : 0), x, y });
		});
	});

	return [...areas, ...lines, ...points];
};
