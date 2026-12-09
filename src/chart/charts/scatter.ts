// A scatter chart: a marker per row, across by its first value and up by its second, as published; a third value makes it a
// bubble, whose area follows its value. Each group has its colour and shape. A group that is off shrinks away; the scale stays.
import { dashOf, PLAIN_CSS } from "../kit";
import type { Ask, Data } from "../data";
import type { Point, Scene } from "../scene";
import type { Shape } from "../draw/markers";
import { gridCrossings } from "./grid-crossings";
import { scatterAxes } from "./scatter-axes";
import { scatterFrame } from "./scatter-frame";
import { type Marker, scatterNames } from "./scatter-names";
import { quadrantOf } from "./scatter-quadrant";

export const SHAPES: Shape[] = ["circle", "triangle", "square", "diamond"];

// The markers arrive from left to right, in at most this many steps of the stagger after the first.
const STEPS = 6;

/** The radius of each row: its share of the largest size by area, from the least to the most, or the size of a marker. */
const radiiOf = (data: Data, ask: Ask): ((row: number) => number) => {
	const { radius, least, most } = (ask.css ?? PLAIN_CSS).scatter;
	const sizes = data.points?.size;
	if (!sizes) return () => radius;
	const top = sizes.reduce<number>((largest, size) => Math.max(largest, Math.abs(size ?? 0)), 0);
	return (row) => (sizes[row] === null || !top ? radius : Math.max(least, Math.sqrt(Math.abs(sizes[row] ?? 0) / top) * most));
};

/** The markers that have a place, largest first, with the step at which each comes: from left to right. */
const markersOf = (data: Data, ask: Ask, at: (row: number) => [number, number]): Marker[] => {
	const radius = radiiOf(data, ask);
	const placed = data.names.flatMap((_name, row) => {
		const series = data.values.findIndex((values) => values[row] !== null);
		if (series < 0) return [];
		const [x, y] = at(row);
		return [{ row, x, y, radius: radius(row), series, step: 0, on: !ask.off.has(series) && !ask.waiting?.(series, row) }];
	});

	const steps = Math.min(placed.length - 1, STEPS);
	const order = [...placed].sort((first, second) => first.x - second.x || first.row - second.row);
	for (const [index, marker] of order.entries()) marker.step = steps ? (index * steps) / (placed.length - 1) : 0;
	return placed.sort((first, second) => second.radius - first.radius || first.row - second.row);
};

export const scatterScene = (data: Data, ask: Ask, layer: Element): Scene => {
	const frame = scatterFrame(data, ask, layer);
	const points = data.points;
	if (!frame || !points) return { width: ask.width, height: 0, marks: [] };

	const markers = markersOf(data, ask, (row) => [frame.x.at(points.x[row] ?? 0), frame.y.at(points.y[row] ?? 0)]);
	const several = data.series.length > 1;
	const ease = (ask.css ?? PLAIN_CSS).scatter.ease || undefined;

	const marks: Point[] = markers.map((marker) => ({
		kind: "point",
		key: `point|${marker.row}`,
		class: "tablechart-point",
		style: "",
		row: marker.step,
		source: { series: marker.series, row: marker.row },
		data: { marker: several ? SHAPES[marker.series % SHAPES.length] : "circle" },
		opacity: marker.on && !ask.empty ? 1 : 0,
		x: marker.x,
		y: marker.y,
		shape: several ? SHAPES[marker.series % SHAPES.length] : "circle",
		open: false,
		size: marker.radius,
		ease,
	}));

	const axes = scatterAxes(frame, data, ask, layer);
	const quadrant = quadrantOf(data, frame, layer);

	// A gridline in the same place as a line of the quadrant is left out: the quadrant's line is there instead.
	const near = (first: number, second: number) => Math.abs(first - second) < 0.5;
	const kept = axes.under.filter((gridline) => !quadrant.lines.some((one) => near(one.x1, one.x2) === near(gridline.x1, gridline.x2) && near(one.x1, gridline.x1) && near(one.y1, gridline.y1)));
	const lines = [...kept, ...quadrant.lines];
	const across = lines.filter((one) => near(one.y1, one.y2)).map((one) => one.y1);
	const up = lines.filter((one) => near(one.x1, one.x2)).map((one) => one.x1);
	const grid = gridCrossings(kept, dashOf(layer, "tablechart-grid"), across, up);

	const names = scatterNames(data, ask, frame, markers, layer, { taken: quadrant.boxes, lines: [...quadrant.lines, ...grid] });
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	return { width: frame.width, height: frame.height, marks: [...grid, ...quadrant.lines, ...marks, ...axes.over, ...axes.texts, ...quadrant.corners, ...names], plot };
};
