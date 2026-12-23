// The legend inside the plot, as in the published library: in the first corner where it touches no mark, number or name.
import { type Box, overlaps } from "../layout/collision";
import type { Mark, Run, Scene, Text } from "../scene";
import { heightIn } from "../charts/line-shape";

export const CORNERS = ["top left", "top right", "bottom left", "bottom right"];

const grown = ([x, y, width, height]: Box, by: number): Box => [x - by, y - by, width + 2 * by, height + 2 * by];

const inside = (x: number, y: number, [bx, by, width, height]: Box): boolean => x >= bx && x <= bx + width && y >= by && y <= by + height;

// ---------------------------------------------------------------------------------------------------------------------------------

/** Whether a line or area touches the box: an area anywhere between its top and bottom, a line with its width. */
const runTouches = (run: Run, box: Box, width: number): boolean => {
	const [x, y, boxWidth, boxHeight] = box;
	// The points of the run count as well, so a peak between two samples still touches.
	const samples = Array.from({ length: 13 }, (_none, index) => x + (index / 12) * boxWidth);
	const across = [...samples, ...run.xs.filter((place) => place >= x && place <= x + boxWidth)];

	return across.some((place) => {
		if (place < run.xs[0] || place > run.xs[run.xs.length - 1]) return false;
		const top = heightIn(run, place);
		if (!run.bottoms) return top >= y - width && top <= y + boxHeight + width;
		const bottom = heightIn({ xs: run.xs, tops: run.bottoms }, place);
		return Math.max(top, bottom) >= y && Math.min(top, bottom) <= y + boxHeight;
	});
};

/** Whether a mark that can be seen touches the box; gridlines do not count, they leave the legend free. */
const touches = (mark: Mark, box: Box, sizeOf: (text: Text) => [number, number]): boolean => {
	if (!mark.opacity) return false;
	if (mark.kind === "box") return overlaps([mark.x, mark.y, mark.width, mark.height], box);
	if (mark.kind === "point") return overlaps([mark.x - mark.size - 1, mark.y - mark.size - 1, 2 * mark.size + 2, 2 * mark.size + 2], box);
	if (mark.kind === "run") return !mark.polar && runTouches(mark, box, 2);

	if (mark.kind === "text") {
		const [width, height] = sizeOf(mark);
		return overlaps([mark.x - width / 2, mark.y - height / 2, width, height], box);
	}

	if (mark.kind === "segment" && !mark.span) {
		return Array.from({ length: 9 }, (_none, index) => index / 8).some((share) => inside(mark.x1 + (mark.x2 - mark.x1) * share, mark.y1 + (mark.y2 - mark.y1) * share, box));
	}

	return false;
};

export interface Spot {
	corner: string;

	/** Where the legend goes, and the area it keeps free with the inset around it, within the plot. */
	box: Box;
	free: Box;
}

/**
 * The first corner of `order` where a legend of `size` touches nothing, `gap` from the edges of the plot; null if none is free.
 * `sizeOf` measures a text of the scene.
 */
export const spotOf = (scene: Scene, size: [number, number], gap: number, order: string[], sizeOf: (text: Text) => [number, number]): Spot | null => {
	const plot = scene.plot;
	if (!plot) return null;

	// A top corner is at the top of the chart, also over the room for the numbers above the highest marks.
	const [width, height] = size;
	const xs = { left: plot.left + gap, right: plot.right - gap - width };
	const ys = { top: gap, bottom: plot.bottom - gap - height };
	if (width > plot.right - plot.left - 2 * gap || height > plot.bottom - 2 * gap) return null;

	for (const corner of order) {
		const [vertical, horizontal] = corner.split(" ") as ["top" | "bottom", "left" | "right"];
		const box: Box = [xs[horizontal], ys[vertical], width, height];
		const near = grown(box, gap / 2);
		if (scene.marks.some((mark) => touches(mark, near, sizeOf))) continue;

		// The free area stays within the plot, so the baseline and the axes stay whole.
		const [freeX, freeY, freeWidth, freeHeight] = grown(box, gap);
		const [fromX, fromY] = [Math.max(freeX, plot.left), Math.max(freeY, 0)];
		const [toX, toY] = [Math.min(freeX + freeWidth, plot.right), Math.min(freeY + freeHeight, plot.bottom)];
		return { corner, box, free: [fromX, fromY, toX - fromX, toY - fromY] };
	}

	return null;
};

/** The gridlines stop at the free area of the legend, on the side it is on. */
export const clearFor = (scene: Scene, spot: Spot): Scene => {
	const [x, y, width, height] = spot.free;
	const onLeft = spot.corner.endsWith("left");
	const atTop = spot.corner.startsWith("top");

	const marks = scene.marks.map((mark): Mark => {
		if (mark.kind !== "segment" || !mark.span) return mark;
		const across = mark.y1 === mark.y2;

		if (across && mark.y1 >= y && mark.y1 <= y + height) {
			return onLeft ? { ...mark, x1: Math.max(mark.x1, x + width) } : { ...mark, x2: Math.min(mark.x2, x) };
		}

		if (!across && mark.x1 >= x && mark.x1 <= x + width) {
			return atTop ? { ...mark, y1: Math.max(Math.min(mark.y1, mark.y2), y + height) } : { ...mark, y2: Math.min(Math.max(mark.y1, mark.y2), y) };
		}

		return mark;
	});

	return { ...scene, marks };
};
