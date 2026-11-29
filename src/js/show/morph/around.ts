// The numbers and leaders of a donut or pie on a toggle: they go round the middle of the ring as their slices turn, not across it.
import { LEADER_CLASS, SLICE_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { eachFrame } from "./animate";
import type { Mapping } from "./paths";
import { markKey, type Snapshot, textKey, textsOf } from "./snapshot";

type Point = [number, number];

// An angle and a distance from the middle.
type Polar = [number, number];

const polarOf = ([x, y]: Point, [middleX, middleY]: Point): Polar => [Math.atan2(y - middleY, x - middleX), Math.hypot(x - middleX, y - middleY)];

const TURN = 2 * Math.PI;

/** From one place to the other round the middle, the short way, while the middle itself moves too. */
const roundPath = (from: Point, to: Point, oldMiddle: Point, middle: Point): ((progress: number) => Point) => {
	const [startAngle, startDistance] = polarOf(from, oldMiddle);
	const [endAngle, endDistance] = polarOf(to, middle);
	const turn = ((((endAngle - startAngle + Math.PI) % TURN) + TURN) % TURN) - Math.PI;

	return (progress) => {
		const angle = startAngle + turn * progress;
		const distance = startDistance + (endDistance - startDistance) * progress;
		const x = oldMiddle[0] + (middle[0] - oldMiddle[0]) * progress;
		const y = oldMiddle[1] + (middle[1] - oldMiddle[1]) * progress;
		return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
	};
};

const middleOf = (slice: Element): Point => [Number(slice.getAttribute("cx")), Number(slice.getAttribute("cy"))];

// ---------------------------------------------------------------------------------------------------------------------------------

/** Moves the leaders and numbers that stay round the middle of the ring, from where they were in `before`. */
export const moveAround = (before: Snapshot, state: ChartState, mapping: Mapping, duration: number): void => {
	const slice = state.svg.querySelector(`circle.${SLICE_CLASS}`);
	if (!state.type.centre || !slice) return;

	// In units of the drawing: the old middle read in the new drawing.
	const middle = middleOf(slice);
	const oldSlice = before.marks.get(markKey(slice))?.[0]?.element;
	const [oldX, oldY] = oldSlice ? middleOf(oldSlice) : middle;
	const oldMiddle: Point = oldSlice ? [mapping.x(oldX), mapping.y(oldY)] : middle;

	const leaders = Array.from(state.svg.querySelectorAll(`line.${LEADER_CLASS}`)).flatMap((leader) => {
		const old = before.marks.get(markKey(leader))?.[0]?.element;
		if (!old) return [];

		const ends = (line: Element, map: (point: Point) => Point) =>
			[["x1", "y1"], ["x2", "y2"]].map(([x, y]) => map([Number(line.getAttribute(x)), Number(line.getAttribute(y))]));

		const from = ends(old, ([x, y]) => [mapping.x(x), mapping.y(y)]);
		const to = ends(leader, (point) => point);
		return [{ leader, paths: from.map((start, index) => roundPath(start, to[index], oldMiddle, middle)) }];
	});

	// On the screen: the middles through the drawing, and each number from where it was to where it is now.
	const screen = state.svg.getScreenCTM();
	const onScreen = ([x, y]: Point): Point => {
		const point = new DOMPoint(x, y).matrixTransform(screen ?? undefined);
		return [point.x, point.y];
	};

	const numbers = textsOf(state).flatMap((text) => {
		const old = before.texts.get(textKey(text));
		if (!old?.centre) return [];

		const rect = text.getBoundingClientRect();
		const now: Point = [rect.left + rect.width / 2, rect.top + rect.height / 2];
		return [{ text, now, path: roundPath(old.centre, now, onScreen(oldMiddle), onScreen(middle)) }];
	});

	const step = (progress: number) => {
		for (const { leader, paths } of leaders) {
			const [[x1, y1], [x2, y2]] = paths.map((path) => path(progress));
			leader.setAttribute("x1", String(x1));
			leader.setAttribute("y1", String(y1));
			leader.setAttribute("x2", String(x2));
			leader.setAttribute("y2", String(y2));
		}

		for (const { text, now, path } of numbers) {
			const [x, y] = path(progress);
			text.style.translate = `${x - now[0]}px ${y - now[1]}px`;
		}
	};

	step(0);

	eachFrame(duration, step, () => {
		for (const { text } of numbers) text.style.removeProperty("translate");
	});
};
