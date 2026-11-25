// Where the legend goes: below the chart, at the top, or inside the plot, in a corner where it touches no mark, text or label.
import { type Config, GRID_CLASS, HOLE_CLASS, LEGEND_CLASS, VIEWBOX_WIDTH } from "../config";
import { placeAt, rectBox } from "../draw/svg";
import { cssLength } from "../shared/settings";
import type { ChartState } from "../types";
import type { Box } from "./collision";

type Place = Config["legendPlace"];
type Point = [number, number];

const PLACES: Place[] = ["below", "top", "inside"];
const CORNERS = ["top left", "top right", "bottom left", "bottom right"];

// The texts in the plot that the legend keeps clear of.
const TEXTS = ".tablechart-value, .tablechart-tick, .tablechart-badge, .tablechart-categories > *, .tablechart-quadrant-name, .tablechart-name";

// The corner each chart had, so it is tried first; and a place a toggle holds while it lays the chart out.
const corners = new WeakMap<HTMLElement, string>();
const holds = new WeakMap<HTMLElement, string>();

/** Where the legend of a chart with `inside` is: its corner, or `below`; null for a legend in another place. */
export const legendSpotOf = (state: ChartState, config: Config): string | null =>
	state.legendElement && legendPlaceOf(state.figure, config) === "inside" ? (state.legendElement.dataset.corner ?? "below") : null;

/** Keeps the legend at `spot` until `releaseLegend`, such as during a toggle: only that corner is tried, or it stays below. */
export const holdLegend = (figure: HTMLElement, spot: string): void => {
	holds.set(figure, spot);
};

export const releaseLegend = (figure: HTMLElement): void => {
	holds.delete(figure);
};

/** `data-chart-legend-place`, or else the `legendPlace` option. */
export const legendPlaceOf = (figure: HTMLElement, config: Config): Place => {
	const asked = figure.getAttribute("data-chart-legend-place")?.trim() as Place | undefined;
	return asked && PLACES.includes(asked) ? asked : config.legendPlace;
};

// ---------------------------------------------------------------------------------------------------------------------------------

const overlaps = ([x, y, width, height]: Box, [ox, oy, oWidth, oHeight]: Box): boolean =>
	x < ox + oWidth && ox < x + width && y < oy + oHeight && oy < y + height;

const inside = ([x, y]: Point, [bx, by, width, height]: Box): boolean => x >= bx && x <= bx + width && y >= by && y <= by + height;

const grown = ([x, y, width, height]: Box, by: number): Box => [x - by, y - by, width + 2 * by, height + 2 * by];

// A paint that shows: not `none`, and not a colour with an alpha of 0.
const painted = (paint: string): boolean => paint !== "none" && paint !== "transparent" && !/^rgba\(.*,\s*0\)$|\/\s*0\)$/.test(paint);

// Points along a line or the outline of a shape, a few units apart, to test a thin line against a box.
const pointsAlong = (shape: SVGGeometryElement): Point[] => {
	const length = shape.getTotalLength();
	const count = Math.min(600, Math.max(2, Math.ceil(length / 3)));
	return Array.from({ length: count + 1 }, (_none, index) => {
		const point = shape.getPointAtLength((length * index) / count);
		return [point.x, point.y];
	});
};

// Whether a mark of the drawing touches the box: a filled shape anywhere in it, a stroke with its width.
const touches = (shape: SVGGeometryElement, box: Box, unit: number): boolean => {
	const style = getComputedStyle(shape);
	// Not the opacity: before the chart is shown, the marks are still see-through.
	const filled = painted(style.fill);
	const stroked = painted(style.stroke);
	const strokeWidth = (Number.parseFloat(style.strokeWidth) || 0) * (style.vectorEffect === "non-scaling-stroke" ? unit : 1);

	if (shape.tagName === "rect" && filled) return overlaps(rectBox(shape), box);
	if (["circle", "ellipse", "polygon"].includes(shape.tagName)) {
		const own = shape.getBBox();
		return overlaps(grown([own.x, own.y, own.width, own.height], strokeWidth / 2), box);
	}

	if (filled) {
		const [x, y, width, height] = box;
		const grid = Array.from({ length: 35 }, (_none, index): Point => [x + ((index % 7) / 6) * width, y + (Math.floor(index / 7) / 4) * height]);
		if (grid.some(([px, py]) => shape.isPointInFill(new DOMPoint(px, py)))) return true;
	}

	return stroked && pointsAlong(shape).some((point) => inside(point, grown(box, strokeWidth / 2)));
};

// The texts of the plot, other than the names in the legend itself, in units of the drawing.
const textBoxes = (state: ChartState, legend: HTMLElement, unit: number): Box[] => {
	const plot = state.plot.getBoundingClientRect();
	return Array.from(state.plot.querySelectorAll<HTMLElement>(TEXTS)).flatMap((text): Box[] => {
		if (legend.contains(text) || text.hidden || text.dataset.place === "none" || text.hasAttribute("data-left-out")) return [];
		const bounds = text.getBoundingClientRect();
		return bounds.width ? [[(bounds.left - plot.left) * unit, (bounds.top - plot.top) * unit, bounds.width * unit, bounds.height * unit]] : [];
	});
};

// The marks of the drawing, without gridlines, holes, copies that fade and the copies of lines over dark bars.
const marksOf = (state: ChartState): SVGGeometryElement[] =>
	Array.from(state.svg.querySelectorAll<SVGGeometryElement>("rect, path, line, circle, ellipse, polygon, polyline")).filter(
		(shape) => !shape.closest("defs, mask, clipPath, [data-ghost]") && !shape.matches(`.${GRID_CLASS}, .${HOLE_CLASS}, [data-kind="cover"]`)
	);

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Puts the legend in the first corner of the plot where it touches nothing, starting with the corner it had; else back below the
 * chart. Returns the area it keeps free, the legend with `--tablechart-legend-inset` around it, or null if it is below.
 */
export const placeLegendInside = (state: ChartState, unit: number, height: number, frame?: Box): Box | null => {
	const legend = state.figure.querySelector<HTMLElement>(`.${LEGEND_CLASS}`);
	if (!legend) return null;

	legend.dataset.place = "inside";
	state.plot.append(legend);

	const width = legend.offsetWidth * unit;
	const tall = legend.offsetHeight * unit;
	const gap = cssLength(state.figure, unit, "--tablechart-legend-inset", "8px") ?? 8 * unit;
	const [left, top, areaWidth, areaHeight] = frame ?? [0, 0, VIEWBOX_WIDTH, height];
	const xs = { left: left + gap, right: left + areaWidth - gap - width };
	const ys = { top: top + gap, bottom: top + areaHeight - gap - tall };

	const texts = textBoxes(state, legend, unit);
	const marks = marksOf(state);
	const free = (box: Box) => !texts.some((text) => overlaps(grown(box, gap / 2), text)) && !marks.some((mark) => touches(mark, grown(box, gap / 2), unit));

	const held = holds.get(state.figure);
	const before = corners.get(state.figure);
	const order = held ? (held === "below" ? [] : [held]) : before ? [before, ...CORNERS.filter((corner) => corner !== before)] : CORNERS;
	const fits = width <= areaWidth - 2 * gap && tall <= areaHeight - 2 * gap;

	for (const corner of fits ? order : []) {
		const [vertical, horizontal] = corner.split(" ") as ["top" | "bottom", "left" | "right"];
		const box: Box = [xs[horizontal], ys[vertical], width, tall];
		if (!free(box)) continue;

		corners.set(state.figure, corner);
		legend.dataset.corner = corner;
		placeAt(legend, box[0] + width / 2, box[1] + tall / 2, VIEWBOX_WIDTH, height);

		// The free area stays within the area, which stops before the baseline or the axes, so those stay whole.
		const [freeX, freeY, freeWidth, freeTall] = grown(box, gap);
		const fromX = Math.max(freeX, left);
		const fromY = Math.max(freeY, top);
		const toX = Math.min(freeX + freeWidth, left + areaWidth);
		const toY = Math.min(freeY + freeTall, top + areaHeight);
		return [fromX, fromY, toX - fromX, toY - fromY];
	}

	// No corner is free: below the chart, after the names of the categories if they are under it.
	delete legend.dataset.place;
	delete legend.dataset.corner;
	legend.style.removeProperty("left");
	legend.style.removeProperty("top");
	const names = state.categories[0]?.parentElement;
	(names?.parentElement === state.figure ? names : state.plot).after(legend);
	return null;
};
