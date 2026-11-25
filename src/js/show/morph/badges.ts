// The labels of annotations, such as the badge of a reference line at the mean: each moves from where it was on the screen to its
// new place, with the hole under it, so the line keeps its gap around the label.
import { BADGE_CLASS, HOLE_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { fadeAlong, fadeIn, resize, shift } from "./animate";
import type { Frame, Snapshot } from "./snapshot";

// The badges that have a hole under them, in the order the holes are made: not those above the bars.
const shownBadges = (state: ChartState): HTMLElement[] =>
	state.annotations.flatMap(({ badge }) => (badge instanceof HTMLElement && badge.offsetWidth && !badge.hasAttribute("data-above") ? [badge] : []));

/** Where a badge is on the screen, and whether it is not shown as its line joins another. */
export type BadgeRect = DOMRect & { joined?: boolean };

// A badge that is not shown as its line joins another, such as two means at one place, is where the badge of that line is.
const rectOf = (badge: HTMLElement, state: ChartState): BadgeRect | null => {
	if (badge.offsetWidth) return badge.getBoundingClientRect();
	const joins = badge.dataset.joins && state.plot.querySelector<HTMLElement>(`.${BADGE_CLASS}[data-note="${badge.dataset.joins}"]`);
	return joins && joins.offsetWidth ? Object.assign(joins.getBoundingClientRect(), { joined: true }) : null;
};

/** Where each badge is on the screen, by annotation; null for one that is not shown. */
export const badgeRects = (state: ChartState): (BadgeRect | null)[] =>
	state.annotations.map(({ badge }) => (badge instanceof HTMLElement ? rectOf(badge, state) : null));

// A badge whose line now joins another moves to the badge of that line and fades out on its way, as its line does.
const joinBadge = (badge: HTMLElement, old: DOMRect, state: ChartState, duration: number): void => {
	const joins = badge.dataset.joins && state.plot.querySelector<HTMLElement>(`.${BADGE_CLASS}[data-note="${badge.dataset.joins}"]`);
	if (!joins) return;

	badge.hidden = false;
	badge.style.left = joins.style.left;
	badge.style.top = joins.style.top;
	const now = badge.getBoundingClientRect();
	const scale = now.width / (badge.offsetWidth || 1) || 1;
	shift(badge, (old.left - now.left) / scale, (old.top - now.top) / scale, duration);
	fadeAlong(badge, 1, 0, duration, () => (badge.hidden = badge.hasAttribute("data-joins")));
};

/** Moves each badge, and the hole under it, from where it was in `before`. */
export const morphBadges = (before: Snapshot, state: ChartState, frame: Frame, duration: number): void => {
	const holes = Array.from(state.svg.querySelectorAll<SVGRectElement>(`rect.${HOLE_CLASS}[data-for="badge"]`));
	const shown = shownBadges(state);

	for (const [index, { badge }] of state.annotations.entries()) {
		const old = before.badges[index];
		if (!(badge instanceof HTMLElement)) continue;
		if (!badge.offsetWidth) {
			if (old && !old.joined) joinBadge(badge, old, state, duration);
			continue;
		}

		// A label that was not shown, such as one of two lines that were at the same place, fades in.
		if (!old) {
			fadeIn(badge, duration, 0, false);
			continue;
		}

		// One that leaves the badge it joined fades in as it moves out, as its line does.
		if (old.joined) fadeAlong(badge, 0, 1, duration);

		const now = badge.getBoundingClientRect();
		const shiftX = old.left - now.left;
		const shiftY = old.top - now.top;
		if (Math.abs(shiftX) < 0.5 && Math.abs(shiftY) < 0.5) continue;

		// In pixels of the page: a slide deck can scale the chart.
		const scale = now.width / (badge.offsetWidth || 1) || 1;
		shift(badge, shiftX / scale, shiftY / scale, duration);

		// The hole moves along, in units of the drawing.
		const hole = holes[shown.indexOf(badge)];
		if (!hole) continue;
		const box = ["x", "y", "width", "height"].map((name) => Number(hole.getAttribute(name))) as [number, number, number, number];
		const from: [number, number, number, number] = [box[0] + shiftX / frame.scaleX, box[1] + shiftY / frame.scaleY, box[2], box[3]];
		resize(hole, from, box, duration);
	}
};
