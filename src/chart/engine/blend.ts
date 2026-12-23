// A mark between two scenes: every number goes from where it was to where it goes, the rest is as in the new scene.
import type { Mark, OverInk, Point, Text } from "../scene";
import { anchoredEnds } from "./anchored";

export const between = (from: number, to: number, progress: number): number => from + (to - from) * progress;

const rowsBetween = (from: number[], to: number[], progress: number, rows?: number[]): number[] =>
	to.map((value, index) => between(from[index] ?? value, value, rows?.[index] ?? progress));

const TURN = 2 * Math.PI;

// At the build, a value fades in over this part of the time of its move, once its mark has nearly settled; else it fades with its mark.
const TEXT_IN = [0.5, 0.85];

// A number of the axis or a title fades out over the first part of the time and in over the last, so the old and new overlap.
const FRAME_FADE = 0.6;

// A number of a slice that is toggled fades out over the first part of the time, and in from early on, so it is seen as it turns.
const SLICE_OUT = [0, 0.2];
const SLICE_IN = [0.1, 0.5];

const share = (time: number, start: number, end: number): number => Math.min(Math.max((time - start) / (end - start), 0), 1);

// A halo that comes is there before the marks under it reach its number.
const HALO_IN = 0.2;

// A number that goes onto a column or off it changes its colour over this first part of the time, and its halo with it.
export const TURN_IN = 0.4;

/** Whether a number that is seen at both ends goes onto a column or off it. */
export const turns = (from: Text, to: Text): boolean => !!from.opacity && !!to.opacity && (from.over ?? 0) !== (to.over ?? 0);

/** A halo that comes changes early, and so does one of a number that changes its colour over a column: over this first part of the time. */
export const haloEarly = (from: Text, to: Text): number => (turns(from, to) ? TURN_IN : (to.halo ?? 0) > (from.halo ?? 0) && !to.haloLate ? HALO_IN : 0);

/** A halo that goes stays while the marks under it go, and fades over the last part of the time; an early one, over the first. */
export const haloAt = (from: number, to: number, time: number, early = to > from ? HALO_IN : 0): number =>
	between(from, to, early ? share(time, 0, early) : share(time, 1 - FRAME_FADE, 1));

// A halo for a gridline goes over this first part of a change and comes over the last part, so it is never over a column on the way.
const GRID_HALO = 0.3;

const gridHaloAt = (from: Text, to: Text, time: number): number => {
	const [start, end] = [from.opacity ? (from.halo ?? 0) : 0, to.opacity ? (to.halo ?? 0) : 0];
	return Math.max(between(start, 0, share(time, 0, GRID_HALO)), between(0, end, share(time, 1 - GRID_HALO, 1)));
};

// A number that comes, goes or moves; one that stays where it is keeps its halo.
const changesWithGridHalo = (from: Text, to: Text): boolean => (!!from.haloLate || !!to.haloLate) && (!from.opacity || !to.opacity || from.x !== to.x || from.y !== to.y);

/** Both ends with the colours over a column, if one has them; a number that comes or goes has the colour of the end where it is seen. */
const overEnds = (from: Text, to: Text): [Text, Text] => {
	if (from.over === undefined && to.over === undefined) return [from, to];
	const strength = (own: Text, other: Text): number => (own.opacity ? own : other).over ?? 0;
	const inkOf = (own: Text, other: Text): OverInk | undefined => (own.over ? own.overInk : (other.overInk ?? own.overInk));
	return [{ ...from, over: strength(from, to), overInk: inkOf(from, to) }, { ...to, over: strength(to, from), overInk: inkOf(to, from) }];
};

// All numbers of a chart have one size, also those that come or go, so they get larger or smaller together.
const fitAt = (from: Text, to: Text, progress: number): Pick<Text, "fit"> =>
	from.fit === undefined && to.fit === undefined ? {} : { fit: between(from.fit ?? 1, to.fit ?? 1, progress) };

const overAt = (from: Text, to: Text, time: number): Pick<Text, "over" | "overInk"> => {
	const [start, end] = overEnds(from, to);
	if (end.over === undefined) return {};
	const progress = share(time, 0, TURN_IN);
	const mix = (name: keyof OverInk): number[] => (end.overInk?.[name] ?? []).map((value, channel) => between(start.overInk?.[name][channel] ?? value, value, progress));
	return { over: between(start.over ?? 0, end.over, progress), overInk: end.overInk && { ink: mix("ink"), through: mix("through") } };
};

/** A number or leader of a slice that comes or goes fades at the end or the start; one already fading goes on with the move. */
const sliceOpacity = (from: number, to: number, progress: number, time: number): number => {
	if (from && to) return between(from, to, progress);
	const [start, end] = to ? SLICE_IN : SLICE_OUT;
	return between(from, to, share(time, start, end));
};

const textOpacity = (from: Text, to: Text, progress: number, time: number): number => {
	const coming = to.opacity > from.opacity;
	const [start, end] = TEXT_IN;
	if (to.frame) return between(from.opacity, to.opacity, coming ? share(time, 1 - FRAME_FADE, 1) : share(time, 0, FRAME_FADE));
	if (from.around && to.around) return sliceOpacity(from.opacity, to.opacity, progress, time);
	return between(from.opacity, to.opacity, coming && from.late ? share(time, start, end) : progress);
};

/** From one spot to another round a middle, the short way, while the middle moves too. */
const roundBetween = ([fromX, fromY]: number[], [fromMiddleX, fromMiddleY]: number[], [toX, toY]: number[], [toMiddleX, toMiddleY]: number[], progress: number, own?: number): [number, number] => {
	const startAngle = Math.atan2(fromY - fromMiddleY, fromX - fromMiddleX);
	const endAngle = Math.atan2(toY - toMiddleY, toX - toMiddleX);
	const turn = own ?? ((((endAngle - startAngle + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
	const angle = startAngle + turn * progress;
	const distance = between(Math.hypot(fromX - fromMiddleX, fromY - fromMiddleY), Math.hypot(toX - toMiddleX, toY - toMiddleY), progress);
	return [between(fromMiddleX, toMiddleX, progress) + Math.cos(angle) * distance, between(fromMiddleY, toMiddleY, progress) + Math.sin(angle) * distance];
};

/** How far a mark turns as its slice does, if both ends have the angle of their slice. */
const turnOf = (from: { angle?: number }, to: { angle?: number }): number | undefined =>
	from.angle === undefined || to.angle === undefined ? undefined : to.angle - from.angle;

// Halfway, so a move that starts from here turns from where the mark is.
const angleAt = (from: { angle?: number }, to: { angle?: number }, progress: number): number | undefined =>
	from.angle === undefined || to.angle === undefined ? to.angle : between(from.angle, to.angle, progress);

/** Round its middle, as its slice turns or else the short way, while the middle moves too; else straight. */
const placeBetween = (from: Text, to: Text, progress: number): [number, number] => {
	if (!from.around || !to.around) return [between(from.x, to.x, progress), between(from.y, to.y, progress)];
	return roundBetween([from.x, from.y], from.around, [to.x, to.y], to.around, progress, turnOf(from, to));
};

/** A text or point that fades where it is does not move; else it moves with its mark. */
const placeOf = (from: Text | Point, to: Text | Point, progress: number): [number, number] => {
	if (to.stay && !to.opacity) return [from.x, from.y];
	if (from.stay && !from.opacity) return [to.x, to.y];
	if (from.kind !== "text" || to.kind !== "text") return [between(from.x, to.x, progress), between(from.y, to.y, progress)];
	const [start, end] = anchoredEnds(from, to);
	return placeBetween(start, end, progress);
};

/** The angle of a text as it moves, with the same ends as its place, so a text that fades where it is keeps its angle. */
const textAngle = (from: Text, to: Text, progress: number): number | undefined => {
	if (to.stay && !to.opacity) return from.angle;
	if (from.stay && !from.opacity) return to.angle;
	const [start, end] = anchoredEnds(from, to);
	return angleAt(start, end, progress);
};

/** `to` at `progress` of the way from `from`, after `time` of the move; marks of another kind do not blend, and are `to` at once. */
export const blend = (from: Mark, to: Mark, progress: number, time = progress, rows?: number[]): Mark => {
	// By time, not progress, so an ease that goes past its end, such as an elastic marker, is not cut off there.
	if (time >= 1 || from.kind !== to.kind) return to;

	if (to.kind === "text" && from.kind === "text") {
		const [x, y] = placeOf(from, to, progress);
		const clip = from.clip && to.clip ? (to.clip.map((value, index) => between(from.clip?.[index] ?? value, value, progress)) as Text["clip"]) : to.clip;
		const halo = from.halo === undefined && to.halo === undefined ? undefined : changesWithGridHalo(from, to) ? gridHaloAt(from, to, time) : haloAt(from.halo ?? 0, to.halo ?? 0, time, haloEarly(from, to));
		// A number that goes keeps its own text, such as the total of a stack that gets empty.
		const written = to.opacity ? to.text : from.text;
		// A number of a slice that goes keeps its colour, such as that for inside, as it turns with its slice.
		const look = !to.opacity && from.opacity && to.around ? { class: from.class, style: from.style, data: from.data } : {};
		const open = from.open === undefined && to.open === undefined ? undefined : between(from.open ?? 1, to.open ?? 1, progress);
		// Its mark halfway, so a move that starts from here keeps the number as far from its mark as it is on the screen.
		const anchor = from.anchor && to.anchor ? ([between(from.anchor[0], to.anchor[0], progress), between(from.anchor[1], to.anchor[1], progress)] as [number, number]) : to.anchor;
		return { ...to, ...look, text: written, open, opacity: textOpacity(from, to, progress, time), x, y, angle: textAngle(from, to, progress), anchor, clip, halo, ...fitAt(from, to, progress), ...overAt(from, to, time) };
	}

	const opacity = between(from.opacity, to.opacity, progress);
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
		const radius = to.radius === undefined ? undefined : at(from.radius ?? 0, to.radius);
		return { ...to, opacity, x: at(from.x, to.x), y: at(from.y, to.y), width: at(from.width, to.width), height: at(from.height, to.height), radius };
	}

	if (to.kind === "run" && from.kind === "run") {
		return {
			...to,
			opacity,
			xs: rowsBetween(from.xs, to.xs, progress, rows),
			tops: rowsBetween(from.tops, to.tops, progress, rows),
			bottoms: to.bottoms && rowsBetween(from.bottoms ?? to.bottoms, to.bottoms, progress, rows),
			reveal: from.reveal === undefined && to.reveal === undefined ? undefined : between(from.reveal ?? 1, to.reveal ?? 1, progress),
		};
	}

	if (to.kind === "segment" && from.kind === "segment") {
		const ink = from.ink && to.ink ? to.ink.map((value, channel) => at(from.ink?.[channel] ?? (channel === 3 ? 1 : value), value)) : to.ink;
		const [start, end] = [from.elbow, to.elbow];
		const elbow = start && end && start.upright === end.upright ? { ...end, x: at(start.x, end.x), y: at(start.y, end.y), bend: at(start.bend, end.bend) } : end;
		const bracket = from.bracket && to.bracket ? { ...to.bracket, at: at(from.bracket.at, to.bracket.at) } : to.bracket;
		const arrow = from.arrow && to.arrow ? at(from.arrow, to.arrow) : to.arrow;
		const draw = from.draw === undefined && to.draw === undefined ? undefined : at(from.draw ?? 1, to.draw ?? 1);
		const ends = { x1: at(from.x1, to.x1), y1: at(from.y1, to.y1), x2: at(from.x2, to.x2), y2: at(from.y2, to.y2) };

		// A leader of a slice goes round the middle of the ring with its number.
		if (from.around && to.around) {
			const [x1, y1] = roundBetween([from.x1, from.y1], from.around, [to.x1, to.y1], to.around, progress, turnOf(from, to));
			const [x2, y2] = roundBetween([from.x2, from.y2], from.around, [to.x2, to.y2], to.around, progress, turnOf(from, to));
			return { ...to, opacity: sliceOpacity(from.opacity, to.opacity, progress, time), ink, x1, y1, x2, y2, angle: angleAt(from, to, progress) };
		}

		return { ...to, opacity, ink, elbow, bracket, arrow, draw, ...ends };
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
			span: at(from.span, to.span),
			gap: at(from.gap ?? 0, to.gap ?? 0),
			corner: at(from.corner ?? 0, to.corner ?? 0),
			cornerEnd: at(from.cornerEnd ?? from.corner ?? 0, to.cornerEnd ?? to.corner ?? 0),
			follow: at(from.follow ?? 0, to.follow ?? 0),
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
	return [...names].every((name) => name === "delay" || sameValue(first[name as keyof Mark], second[name as keyof Mark]));
};
