// A mark between two scenes: every number goes from where it was to where it goes, the rest is as in the new scene.
import type { Mark, Text } from "../scene";

/** How far a mark is; a line or area can be further along at one row than at another. */
export type Progress = number | ((row: number) => number);

export const between = (from: number, to: number, progress: number): number => from + (to - from) * progress;

const rowsBetween = (from: number[], to: number[], progress: (row: number) => number): number[] =>
	to.map((value, index) => between(from[index] ?? value, value, progress(index)));

const TURN = 2 * Math.PI;

/** Round its middle, the short way, while the middle moves too; else straight. */
const placeBetween = (from: Text, to: Text, progress: number): [number, number] => {
	if (!from.around || !to.around) return [between(from.x, to.x, progress), between(from.y, to.y, progress)];

	const [fromX, fromY] = from.around;
	const [toX, toY] = to.around;
	const startAngle = Math.atan2(from.y - fromY, from.x - fromX);
	const endAngle = Math.atan2(to.y - toY, to.x - toX);
	const turn = ((((endAngle - startAngle + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
	const angle = startAngle + turn * progress;
	const distance = between(Math.hypot(from.x - fromX, from.y - fromY), Math.hypot(to.x - toX, to.y - toY), progress);
	return [between(fromX, toX, progress) + Math.cos(angle) * distance, between(fromY, toY, progress) + Math.sin(angle) * distance];
};

/** `to` at `timing` of the way from `from`; marks of another kind do not blend, and are `to` at once. */
export const blend = (from: Mark, to: Mark, timing: Progress): Mark => {
	const atRow = typeof timing === "number" ? () => timing : timing;

	// A line or area is done, and as visible as it gets, when its last row is.
	const progress = typeof timing === "number" ? timing : Math.min(...(to.kind === "run" ? to.xs.map((_x, row) => timing(row)) : [timing(0)]));
	if (progress >= 1 || from.kind !== to.kind) return to;
	const opacity = between(from.opacity, to.opacity, progress);
	const at = (start: number, end: number) => between(start, end, progress);

	// A mark that fades where it is does not move: it goes from the place it had, and comes at its new place.
	if (to.stay && !to.opacity) return { ...from, opacity };
	if (from.stay && !from.opacity) return { ...to, opacity };

	if (to.kind === "box" && from.kind === "box") {
		return { ...to, opacity, x: at(from.x, to.x), y: at(from.y, to.y), width: at(from.width, to.width), height: at(from.height, to.height) };
	}

	if (to.kind === "run" && from.kind === "run") {
		return {
			...to,
			opacity,
			xs: rowsBetween(from.xs, to.xs, atRow),
			tops: rowsBetween(from.tops, to.tops, atRow),
			bottoms: to.bottoms && rowsBetween(from.bottoms ?? to.bottoms, to.bottoms, atRow),
		};
	}

	if (to.kind === "point" && from.kind === "point") return { ...to, opacity, x: at(from.x, to.x), y: at(from.y, to.y), size: at(from.size, to.size) };

	if (to.kind === "segment" && from.kind === "segment") {
		return { ...to, opacity, x1: at(from.x1, to.x1), y1: at(from.y1, to.y1), x2: at(from.x2, to.x2), y2: at(from.y2, to.y2) };
	}

	if (to.kind === "arc" && from.kind === "arc") {
		return {
			...to,
			opacity,
			cx: at(from.cx, to.cx),
			cy: at(from.cy, to.cy),
			inner: at(from.inner, to.inner),
			outer: at(from.outer, to.outer),
			start: at(from.start, to.start),
			length: at(from.length, to.length),
		};
	}

	if (to.kind === "text" && from.kind === "text") {
		const [x, y] = placeBetween(from, to, progress);
		return { ...to, opacity, x, y };
	}

	return to;
};

// ---------------------------------------------------------------------------------------------------------------------------------

const sameValue = (first: unknown, second: unknown): boolean =>
	Array.isArray(first) && Array.isArray(second) ? first.length === second.length && first.every((value, index) => sameValue(value, second[index])) : first === second;

/** Whether a mark is the same in both scenes, apart from its timing, so it does not move and is not written again. */
export const sameMark = (first: Mark, second: Mark): boolean => {
	const names = new Set([...Object.keys(first), ...Object.keys(second)]);
	return [...names].every((name) => name === "delay" || name === "rowDelays" || sameValue(first[name as keyof Mark], second[name as keyof Mark]));
};
