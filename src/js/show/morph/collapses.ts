// The places in a stack of the series that are off: a series that goes collapses onto its place, one that comes grows from it.
import { AREA_CLASS, COLLAPSE_CLASS } from "../../config";

/** A run of a series as an area or a line, the same for a mark and for the shape of its place. */
export const runKey = (element: Element): string | null => {
	const area = element.closest(`.${AREA_CLASS}`);
	const kind = element.classList.contains(COLLAPSE_CLASS) ? element.getAttribute("data-kind") : area ? "area" : "line";
	const series = (area ?? element).getAttribute("data-series");
	const from = element.getAttribute("data-from");
	const to = element.getAttribute("data-to");
	return series && from && to ? [kind, series, from, to].join("|") : null;
};

/** The shapes of the places of the series that are off, by their run. */
export const collapsesOf = (svg: SVGSVGElement): Map<string, Element> => {
	const shapes = new Map<string, Element>();

	for (const shape of svg.querySelectorAll(`defs > .${COLLAPSE_CLASS}`)) {
		const key = runKey(shape);
		if (key) shapes.set(key, shape);
	}

	return shapes;
};

// ---------------------------------------------------------------------------------------------------------------------------------

const TOKEN = /[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

// How many numbers each command has, and which of them is the height of the point it ends on.
const ENDS: Record<string, [number, number]> = { M: [2, 1], L: [2, 1], C: [6, 5], S: [4, 3], Q: [4, 3], T: [2, 1], V: [1, 0] };

/** The height of each row of a line: after M, the end of each straight or curved piece, or each V of a step. */
const rowHeights = (path: string): number[] => {
	const heights: number[] = [];
	let command = "";
	let numbers: number[] = [];

	const close = () => {
		const ends = ENDS[command];
		if (!ends) return;
		for (let index = 0; index + ends[0] <= numbers.length; index += ends[0]) heights.push(numbers[index + ends[1]]);
	};

	for (const token of path.match(TOKEN) ?? []) {
		if (!/[A-Za-z]/.test(token)) {
			numbers.push(Number(token));
			continue;
		}

		close();
		command = token;
		numbers = [];
	}

	close();
	return heights;
};

/** Where a point of `series` in row `row` (from 1) has its place, from the line of that place; null if it has none. */
export const placeOfPoint = (lines: Map<string, string>, series: string, row: number): number | null => {
	for (const [key, path] of lines) {
		const [kind, own, from, to] = key.split("|");
		if (kind !== "line" || own !== series || row < Number(from) || row > Number(to)) continue;
		return rowHeights(path)[row - Number(from)] ?? null;
	}

	return null;
};

/** The paths of the shapes, by their run, as they are now. */
export const pathsOf = (shapes: Map<string, Element>): Map<string, string> =>
	new Map([...shapes].flatMap(([key, shape]): [string, string][] => {
		const path = shape.getAttribute("d");
		return path ? [[key, path]] : [];
	}));
