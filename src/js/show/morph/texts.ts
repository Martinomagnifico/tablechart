// The numbers on the marks and along the axes: a number moves, a new one fades in, and one that is gone fades out.
import { TICK_CLASS, VALUES_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { drift, fadeIn, fadeOut, slide } from "./animate";
import { type Drift, isColumnValue } from "./drift";
import { type Frame, markKey, marksOf, type Snapshot, textKey, textsOf } from "./snapshot";
import { type StackMove, stackKey } from "./stacks";

/** Moves the numbers of the new layout from where they were in `before`. */
export const morphTexts = (before: Snapshot, state: ChartState, frame: Frame, baseline: Drift, stacks: Map<string, StackMove>, duration: number): void => {
	// An old place, in percent of the old plot, as a share of the new plot.
	const from = before.frame.plot;
	const to = frame.plot;

	const left = (value: string): string => {
		const pixels = from.left + (Number.parseFloat(value) / 100) * from.width - to.left;
		return `${(pixels / (to.width || 1)) * 100}%`;
	};

	const top = (value: string): string => {
		const pixels = from.top + (Number.parseFloat(value) / 100) * from.height - to.top;
		return `${(pixels / (to.height || 1)) * 100}%`;
	};

	// The move of the baseline in pixels, for the numbers of columns that come or go. The number of a part of a stack goes to,
	// or comes from, the edge that part shrinks onto: `gone` says which.
	const shiftOf = (text: HTMLElement, gone: boolean) => {
		const stack = stacks.get(stackKey(text));
		const along = stack ? stack.half + (gone ? stack.shift : -stack.shift) : 0;
		const shift = stack ? (stack.axis ? { x: 0, y: along } : { x: along, y: 0 }) : baseline;
		const sign = stack && !gone ? -1 : 1;
		return { moves: shift.x || shift.y, shiftX: sign * shift.x * frame.scaleX, shiftY: sign * shift.y * frame.scaleY };
	};

	const newKeys = marksOf(state).map(markKey);

	// Its own transform, such as the centring on its place, and a shift before it.
	const ownOf = (text: Element) => {
		const transform = getComputedStyle(text).transform;
		return transform === "none" ? "" : transform;
	};

	const shifted = (own: string, x: number, y: number) => `translate(${x}px, ${y}px) ${own}`.trim();

	// How far a number that was still moving was from where `text` is now, on the screen.
	const offsetOf = (centre: [number, number] | null, text: Element): [number, number] => {
		if (!centre) return [0, 0];
		const rect = text.getBoundingClientRect();
		return [centre[0] - rect.left - rect.width / 2, centre[1] - rect.top - rect.height / 2];
	};

	const seen = new Set<string>();

	for (const element of textsOf(state)) {
		const key = textKey(element);
		seen.add(key);
		const old = before.texts.get(key);

		if (!old) {
			fadeIn(element, duration);

			// A number of a new column comes up with it, from where the baseline was.
			const { moves, shiftX, shiftY } = shiftOf(element, false);

			if (moves && isColumnValue(newKeys, element)) {
				const transform = getComputedStyle(element).transform;
				const own = transform === "none" ? "" : transform;
				drift(element, `translate(${-shiftX}px, ${-shiftY}px) ${own}`.trim(), own || "none", duration, false);
			}

			continue;
		}

		// A number that was still moving goes on from where it was on the screen, and fades on if it was fading.
		if (old.opacity !== null && old.opacity < 1) fadeIn(element, duration, old.opacity);

		if (old.centre) {
			const own = ownOf(element);
			const [x, y] = offsetOf(old.centre, element);
			drift(element, shifted(own, x, y), own || "none", duration, false);
			continue;
		}

		const start = { left: left(old.left), top: top(old.top) };
		const moved = start.left !== element.style.left || start.top !== element.style.top;
		if (moved) slide(element, start, duration);
	}

	const values = state.plot.querySelector(`.${VALUES_CLASS}`) ?? state.plot;

	// The boxes of the numbers along the axes are as large as the plot, so any of them takes a number of either side.
	const ticks = state.plot.querySelector(`.${TICK_CLASS}s`);

	for (const [key, old] of before.texts) {
		if (seen.has(key)) continue;
		const into = old.element.classList.contains(TICK_CLASS) ? ticks : values;
		if (!into) continue;

		const ghost = fadeOut(
			old.element,
			into,
			duration,
			false,
			(copy) => {
				(copy as HTMLElement).style.left = left(old.left);
				(copy as HTMLElement).style.top = top(old.top);
			},
			old.opacity ?? undefined
		);

		// A number of a column that is gone moves with the baseline, as its column does; one that was still moving goes on from there.
		// Its own transform is read from the copy, which is on the page.
		const { moves, shiftX, shiftY } = shiftOf(old.element, true);
		const along = moves && into === values && isColumnValue(before.marks.keys(), old.element);
		const own = ownOf(ghost);
		const [x, y] = offsetOf(old.centre, ghost);

		if (along || x || y) drift(ghost, shifted(own, x, y), shifted(own, x + (along ? shiftX : 0), y + (along ? shiftY : 0)), duration);
	}
};
