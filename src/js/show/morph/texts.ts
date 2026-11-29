// The numbers on the marks and along the axes: a number moves, a new one fades in, and one that is gone fades out.
import { BAR_CLASS, PIECE_CLASS, TICK_CLASS, VALUES_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { drift, fadeIn, fadeOut, shift, slide } from "./animate";
import { followPart } from "./crop";
import { type Drift, isColumnValue } from "./drift";
import { type Frame, markKey, marksOf, type Snapshot, textKey, textsOf } from "./snapshot";
import { axisOf, type StackMove, stackKey } from "./stacks";

/** Moves the numbers of the new layout from where they were in `before`. */
export const morphTexts = (
	before: Snapshot,
	state: ChartState,
	frame: Frame,
	baseline: Drift,
	stacks: Map<string, StackMove>,
	duration: number
): void => {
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

	// The move of the baseline in pixels, for the numbers of columns that come or go.
	const moves = !!(baseline.x || baseline.y);
	const shiftX = baseline.x * frame.scaleX;
	const shiftY = baseline.y * frame.scaleY;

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
	const axis = axisOf(state);

	// The column, bar or part of a stack that a number is on, or the fading copy of that part.
	const markOf = (text: Element, ghost = false): Element | null =>
		state.svg.querySelector(
			`:is(.${BAR_CLASS}, .${PIECE_CLASS}):not(g)${ghost ? "[data-ghost]" : ":not([data-ghost])"}` +
				`[data-row="${text.getAttribute("data-row")}"][data-series="${text.getAttribute("data-series")}"]`
		);

	// A number on a part of a stack that comes or goes, or one that starts or stops fitting on a mark that stays, follows that mark
	// frame by frame. It fades as a whole: its edge keeps the colour of that mark.
	const followed = (text: Element, gone: boolean): Element | null => {
		if (stacks.has(stackKey(text))) return markOf(text, gone);

		// Only a number inside its mark; one above or beside it fades in or out where it is.
		if ((text as HTMLElement).dataset.place !== "inside") return null;
		const mark = markOf(text);
		return mark && before.marks.has(markKey(mark)) ? mark : null;
	};

	for (const element of textsOf(state)) {
		const key = textKey(element);
		seen.add(key);
		const old = before.texts.get(key);

		if (!old) {
			const mark = followed(element, false);

			if (mark) {
				fadeIn(element, duration, 0, false);
				followPart(element, mark, axis, duration);
				continue;
			}

			fadeIn(element, duration);

			// A number of a new column comes up with it, from where the baseline was.
			if (moves && isColumnValue(newKeys, element)) {
				const transform = getComputedStyle(element).transform;
				const own = transform === "none" ? "" : transform;
				drift(element, `translate(${-shiftX}px, ${-shiftY}px) ${own}`.trim(), own || "none", duration, false);
			}

			continue;
		}

		// A number that was still moving goes on from where it was on the screen, and fades on if it was fading.
		if (old.opacity !== null && old.opacity < 1) fadeIn(element, duration, old.opacity);

		// Frame by frame, on the clock of the marks, so a number stays with its point or part. Round a ring, see `moveAround`.
		if (old.centre && state.type.centre) continue;

		if (old.centre) {
			const [x, y] = offsetOf(old.centre, element);
			if (x || y) shift(element, x, y, duration);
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

		const mark = into === values ? followed(old.element, true) : null;

		const place = (copy: Element) => {
			const style = (copy as HTMLElement).style;
			style.left = left(old.left);
			style.top = top(old.top);
			style.fontSize = old.size;

			// Without the shift and crop of an earlier move: where it was on the screen is in `old.centre`.
			style.removeProperty("translate");
			style.removeProperty("clip-path");
		};

		const ghost = fadeOut(old.element, into, duration, { place, from: old.opacity ?? undefined, edge: !mark });

		if (mark) {
			followPart(ghost as HTMLElement, mark, axis, duration);
			continue;
		}

		// A number of a column that is gone moves with the baseline, as its column does; one that was still moving goes on from there.
		// Its own transform is read from the copy, which is on the page.
		const along = moves && into === values && isColumnValue(before.marks.keys(), old.element);
		const own = ownOf(ghost);
		const [x, y] = offsetOf(old.centre, ghost);

		if (along || x || y) drift(ghost, shifted(own, x, y), shifted(own, x + (along ? shiftX : 0), y + (along ? shiftY : 0)), duration);
	}
};
