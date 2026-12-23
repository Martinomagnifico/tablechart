// The frame of a polar chart: a spoke per category, rings or polygons at the numbers of the scale, the numbers, and the names round the outside.
import { type Ask, type Data, nameOpacity } from "../../data";
import { strokeWidthOf, textHeight, textWidth } from "../../measure";
import type { Arc, Mark, Run, Segment, Text } from "../../scene";
import { nameKey } from "../common";
import { type Circle, NAME_GAP, placeAt, TURN } from "./circle";

/** Where the sides of spokes of `width` stop overlapping: their faint lines would add up to a bright dot in the middle. */
const hubOf = (circle: Circle, width: number): number => Math.min(Math.max((width / 2) / Math.tan(Math.min(circle.band, Math.PI) / 2), 0), circle.radius);

const spokeOf = (circle: Circle, row: number, start: number): Segment => {
	const [x1, y1] = placeAt(circle, circle.angles[row], start);
	const [x2, y2] = placeAt(circle, circle.angles[row], circle.radius);
	return { kind: "segment", key: `spoke|${row}`, class: "tablechart-grid", style: "", row: 0, opacity: 1, frame: true, x1, y1, x2, y2 };
};

const ringOf = (circle: Circle, value: number, radius: number): Arc => ({
	kind: "arc",
	key: `grid|${value}`,
	class: "tablechart-grid",
	style: "",
	row: 0,
	opacity: 1,
	frame: true,
	cx: circle.cx,
	cy: circle.cy,
	inner: 0,
	outer: radius,
	start: 0,
	span: TURN,
});

// Fills the middle once, where the spokes would overlap.
const centreOf = (circle: Circle, radius: number): Arc => ({ ...ringOf(circle, 0, radius), key: "hub", class: "tablechart-grid tablechart-polar-hub" });

const polygonOf = (circle: Circle, value: number, radius: number): Run => ({
	kind: "run",
	key: `grid|${value}`,
	class: "tablechart-grid",
	style: "",
	row: 0,
	opacity: 1,
	frame: true,
	xs: circle.angles,
	tops: circle.angles.map(() => radius),
	bottoms: null,
	gaps: circle.angles.map(() => false),
	smooth: false,
	polar: { cx: circle.cx, cy: circle.cy },
});

/** A number of the scale on its ring, halfway between the last spoke and the first, where no marker or wedge is. */
const tickOf = (circle: Circle, value: number, round: boolean): Text => {
	const half = circle.band / 2;
	const [x, y] = placeAt(circle, TURN - half, circle.radiusOf(value) * (round ? 1 : Math.cos(half)));
	return { kind: "text", key: `tick|${value}`, class: "tablechart-tick", style: "", row: 0, opacity: 1, frame: true, x, y, text: circle.tickText(value), halo: 1 };
};

/** The name of a category, outside the circle on its spoke: its middle as far out as its own size needs. */
const nameOf = (data: Data, ask: Ask, circle: Circle, row: number, layer: Element): Text => {
	const angle = circle.angles[row];
	const [halfWidth, halfHeight] = [textWidth(data.names[row], layer, "tablechart-name") / 2, textHeight(layer, "tablechart-name") / 2];
	const out = circle.radius + NAME_GAP + Math.abs(Math.sin(angle)) * halfWidth + Math.abs(Math.cos(angle)) * halfHeight;
	const [x, y] = placeAt(circle, angle, out);
	const opacity = nameOpacity(ask, data.series.length, row);
	return { kind: "text", key: `name|${row}`, class: "tablechart-name", style: "", row, opacity, frame: true, x, y, text: data.names[row], ...nameKey(data, row) };
};

/** Under the marks: the spokes and the grid; over them: the numbers of the scale and the names. */
export const polarFrame = (data: Data, ask: Ask, circle: Circle, layer: Element, round: boolean): { under: Mark[]; over: Mark[] } => {
	const top = circle.ticks[circle.ticks.length - 1];
	const levels = ask.grid ? circle.ticks.filter((value) => value > 0) : [top];
	const gridOf = round ? ringOf : polygonOf;
	const grid = levels.map((value) => gridOf(circle, value, circle.radiusOf(value)));
	const ticks = ask.axis ? circle.ticks.filter((value) => value > 0).map((value) => tickOf(circle, value, round)) : [];
	const names = data.names.map((_name, row) => nameOf(data, ask, circle, row, layer));
	const hub = hubOf(circle, strokeWidthOf(layer, "tablechart-grid"));
	const spokes = data.names.map((_name, row) => spokeOf(circle, row, hub));
	return { under: [...(hub > 0.01 ? [centreOf(circle, hub)] : []), ...spokes, ...grid], over: [...ticks, ...names] };
};
