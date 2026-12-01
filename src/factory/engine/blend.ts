// A mark between two scenes: every number goes from where it was to where it goes, the rest is as in the new scene.
import type { Mark, Point, Text } from "../scene";

/** How far a mark is; a line or area can be further along at one row than at another. */
export type Progress = number | ((row: number) => number);

export const between = (from: number, to: number, progress: number): number => from + (to - from) * progress;

const rowsBetween = (from: number[], to: number[], progress: (row: number) => number): number[] =>
	to.map((value, index) => between(from[index] ?? value, value, progress(index)));

// A loop, not Math.min(...rows): thousands of arguments on every frame.
const slowest = (count: number, progress: (row: number) => number): number => {
	let lowest = progress(0);
	for (let row = 1; row < count; row++) lowest = Math.min(lowest, progress(row));
	return lowest;
};

const TURN = 2 * Math.PI;

// At the build, a value fades in over this part of the time of its move, once its mark has nearly settled; else it fades with its mark.
export const TEXT_IN = [0.5, 0.85];

// A number of the axis or a title fades out over the first part of the time and in over the last, so the old and new overlap.
export const FRAME_FADE = 0.6;

const share = (time: number, start: number, end: number): number => Math.min(Math.max((time - start) / (end - start), 0), 1);

const textOpacity = (from: Text, to: Text, progress: number, time: number): number => {
	const coming = to.opacity > from.opacity;
	const [start, end] = TEXT_IN;
	if (to.frame) return between(from.opacity, to.opacity, coming ? share(time, 1 - FRAME_FADE, 1) : share(time, 0, FRAME_FADE));
	return between(from.opacity, to.opacity, coming && from.late ? share(time, start, end) : progress);
};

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

/** A text or point that fades where it is does not move; else it moves with its mark. */
const placeOf = (from: Text | Point, to: Text | Point, progress: number): [number, number] => {
	if (to.stay && !to.opacity) return [from.x, from.y];
	if (from.stay && !from.opacity) return [to.x, to.y];
	// A number that could not be seen comes at its new place; it moves only if it was seen at the old one.
	if (from.kind === "text" && !from.opacity && !from.late && !to.frame) return [to.x, to.y];
	return from.kind === "text" && to.kind === "text" ? placeBetween(from, to, progress) : [between(from.x, to.x, progress), between(from.y, to.y, progress)];
};

/** `to` at `timing` of the way from `from`, after `time` of the move; marks of another kind do not blend, and are `to` at once. */
export const blend = (from: Mark, to: Mark, timing: Progress, time = typeof timing === "number" ? timing : 1): Mark => {
	const atRow = typeof timing === "number" ? () => timing : timing;

	// A line or area is done, and as visible as it gets, when its last row is.
	const progress = typeof timing === "number" ? timing : slowest(to.kind === "run" ? to.xs.length : 1, timing);
	if (progress >= 1 || from.kind !== to.kind) return to;

	if (to.kind === "text" && from.kind === "text") {
		const [x, y] = placeOf(from, to, progress);
		return { ...to, opacity: textOpacity(from, to, progress, time), x, y };
	}

	const opacity = to.sharp ? (to.opacity > from.opacity ? to.opacity : from.opacity) : between(from.opacity, to.opacity, progress);
	const at = (start: number, end: number) => between(start, end, progress);

	// A point that comes grows from nothing, and one that goes shrinks to nothing.
	if (to.kind === "point" && from.kind === "point") {
		const [x, y] = placeOf(from, to, progress);
		return { ...to, opacity, x, y, size: at(from.opacity ? from.size : 0, to.opacity ? to.size : 0) };
	}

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
			reveal: from.reveal === undefined && to.reveal === undefined ? undefined : between(from.reveal ?? 1, to.reveal ?? 1, progress),
		};
	}

	if (to.kind === "segment" && from.kind === "segment") {
		const ink = from.ink && to.ink ? to.ink.map((value, channel) => at(from.ink?.[channel] ?? (channel === 3 ? 1 : value), value)) : to.ink;
		return { ...to, opacity, ink, x1: at(from.x1, to.x1), y1: at(from.y1, to.y1), x2: at(from.x2, to.x2), y2: at(from.y2, to.y2) };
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
