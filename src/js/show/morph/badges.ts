// The labels of annotations, such as the badge of a reference line at the mean: each moves from where it was on the screen to its
// new place, with the hole under it, so the line keeps its gap around the label.
import { BADGE_CLASS, HOLE_CLASS } from "../../config";
import { BRACKET_ATTRIBUTE } from "../../annotations/badge";
import { rectBox } from "../../draw/svg";
import type { ChartState } from "../../types";
import { eachFrame, fadeAlong, fadeIn, resize, shift } from "./animate";
import type { Frame, Snapshot } from "./snapshot";

// The badges that have a hole under them, in the order the holes are made: not those above the bars.
const shownBadges = (state: ChartState): HTMLElement[] =>
	state.annotations.flatMap(({ badge }) => (badge instanceof HTMLElement && badge.offsetWidth && !badge.hasAttribute("data-above") ? [badge] : []));

/** Where a badge is on the screen, whether it is not shown as its line joins another, and whether its text in brackets was left out. */
export type BadgeRect = DOMRect & { joined?: boolean; met?: boolean };

// A badge that is not shown as its line joins another, such as two means at one place, is where the badge of that line is.
const rectOf = (badge: HTMLElement, state: ChartState): BadgeRect | null => {
	if (badge.offsetWidth) return Object.assign(badge.getBoundingClientRect(), { met: badge.hasAttribute("data-met") });
	const joins = badge.dataset.joins && state.plot.querySelector<HTMLElement>(`.${BADGE_CLASS}[data-note="${badge.dataset.joins}"]`);
	return joins && joins.offsetWidth ? Object.assign(joins.getBoundingClientRect(), { joined: true }) : null;
};

/** Where each badge is on the screen, by annotation; null for one that is not shown. */
export const badgeRects = (state: ChartState): (BadgeRect | null)[] =>
	state.annotations.map(({ badge }) => (badge instanceof HTMLElement ? rectOf(badge, state) : null));

// From the middle of the old label to the middle of the new one: a label is centred on its line, and its text can change width,
// such as "Mean: 54" that gets to be "Mean of all: 54" when two lines part.
const middleShift = (old: DOMRect, now: DOMRect): [number, number] => [
	old.left + old.width / 2 - (now.left + now.width / 2),
	old.top + old.height / 2 - (now.top + now.height / 2),
];

// The text in brackets narrows as it fades out, or widens as it fades in, so the label changes width smoothly. Text cannot get
// narrower, so less and less of it shows, cut off at its end.
const squeeze = (badge: HTMLElement, from: number, to: number, duration: number): void => {
	for (const bracket of badge.querySelectorAll<HTMLElement>(`[${BRACKET_ATTRIBUTE}]`)) {
		bracket.style.cssText = "display: inline-block; white-space: pre; overflow: hidden; vertical-align: top;";
		const full = bracket.scrollWidth;

		const write = (progress: number) => {
			const share = from + (to - from) * progress;
			bracket.style.width = `${full * share}px`;
			bracket.style.opacity = String(share);
		};

		write(0);
		eachFrame(duration, write, () => bracket.removeAttribute("style"), () => badge.isConnected);
	}
};

// The colour behind the chart, as measured, like the covers over bars use.
const SURFACE = "var(--tablechart-surface, var(--_surface, Canvas))";

const clear = (badge: HTMLElement): boolean => {
	const fill = getComputedStyle(badge).backgroundColor;
	return fill === "transparent" || /^rgba\(.*,\s*0\)$/.test(fill);
};

// While a label moves or fades, it has the colour behind the chart if it has no background, so labels that pass or swap places
// do not show their texts through each other.
const filling = new WeakSet<HTMLElement>();

const fill = (badge: HTMLElement, duration: number): void => {
	if (filling.has(badge) || !clear(badge)) return;
	filling.add(badge);
	badge.style.background = SURFACE;

	eachFrame(duration, () => {}, () => {
		badge.style.removeProperty("background");
		filling.delete(badge);
	});
};

// Above the labels that only move, which are ordered from the middle of their row.
const ON_TOP = 100;

/** Labels that only move, per row or side: the nearer the middle, the higher, so with three the middle one is on top. */
const stackFromMiddle = (moving: HTMLElement[], duration: number): void => {
	const rows = new Map<string, HTMLElement[]>();
	for (const badge of moving) {
		const row = badge.getAttribute("data-side") ?? (badge.hasAttribute("data-top") ? "top" : badge.hasAttribute("data-above") ? "above" : "plot");
		rows.set(row, [...(rows.get(row) ?? []), badge]);
	}

	for (const [row, badges] of rows) {
		const along = (badge: HTMLElement) => Number.parseFloat(row === "left" || row === "right" ? badge.style.top : badge.style.left);
		const sorted = [...badges].sort((first, second) => along(first) - along(second));
		const middle = (sorted.length - 1) / 2;

		for (const [index, badge] of sorted.entries()) {
			if (badge.style.zIndex) continue;
			badge.style.zIndex = String(2 + Math.round(sorted.length - Math.abs(index - middle)));
			eachFrame(duration, () => {}, () => badge.style.removeProperty("z-index"));
		}
	}
};

// While two labels come together or part, the one that stays is on top, so the one that fades does so under it.
const layer = (staying: HTMLElement, fading: HTMLElement, duration: number): void => {
	staying.style.zIndex = String(ON_TOP);
	fading.style.zIndex = "1";
	fill(staying, duration);
	fill(fading, duration);

	eachFrame(duration, () => {}, () => {
		staying.style.removeProperty("z-index");
		fading.style.removeProperty("z-index");
	});
};

// The label that a label which leaves another was joined with: the one that was shown at the same place.
const leftBehind = (old: BadgeRect, before: Snapshot, state: ChartState): HTMLElement | null => {
	const index = before.badges.findIndex((one) => one && !one.joined && Math.abs(one.left - old.left) < 0.5 && Math.abs(one.top - old.top) < 0.5);
	const badge = index < 0 ? null : state.annotations[index]?.badge;
	return badge instanceof HTMLElement ? badge : null;
};

// A badge whose line now joins another moves to the badge of that line and fades out on its way, as its line does.
const joinBadge = (badge: HTMLElement, old: BadgeRect, state: ChartState, duration: number): void => {
	const joins = badge.dataset.joins && state.plot.querySelector<HTMLElement>(`.${BADGE_CLASS}[data-note="${badge.dataset.joins}"]`);
	if (!joins) return;

	badge.hidden = false;
	badge.style.left = joins.style.left;
	badge.style.top = joins.style.top;
	if (badge.hasAttribute("data-met") && !old.met) squeeze(badge, 1, 0, duration);
	const now = badge.getBoundingClientRect();
	const scale = now.width / (badge.offsetWidth || 1) || 1;
	const [shiftX, shiftY] = middleShift(old, now);
	shift(badge, shiftX / scale, shiftY / scale, duration);
	fadeAlong(badge, 1, 0, duration, () => (badge.hidden = badge.hasAttribute("data-joins")));
	layer(joins, badge, duration);
};

/** Moves each badge, and the hole under it, from where it was in `before`. */
export const morphBadges = (before: Snapshot, state: ChartState, frame: Frame, duration: number): void => {
	const holes = Array.from(state.svg.querySelectorAll<SVGRectElement>(`rect.${HOLE_CLASS}[data-for="badge"]`));
	const shown = shownBadges(state);
	const moving: HTMLElement[] = [];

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
			fill(badge, duration);
			continue;
		}

		// One that leaves the badge it joined fades in as it moves out, as its line does, and its text in brackets widens.
		if (old.joined) {
			fadeAlong(badge, 0, 1, duration);
			if (!badge.hasAttribute("data-met")) squeeze(badge, 0, 1, duration);
			const staying = leftBehind(old, before, state);
			if (staying && staying !== badge) layer(staying, badge, duration);
		}

		// Its text in brackets narrows away as its line meets another, and widens again as they part.
		if (old.met !== undefined && badge.hasAttribute("data-met") !== old.met) squeeze(badge, old.met ? 0 : 1, old.met ? 1 : 0, duration);

		const now = badge.getBoundingClientRect();
		const [shiftX, shiftY] = middleShift(old, now);
		if (Math.abs(shiftX) < 0.5 && Math.abs(shiftY) < 0.5) continue;

		// In pixels of the page: a slide deck can scale the chart.
		const scale = now.width / (badge.offsetWidth || 1) || 1;
		shift(badge, shiftX / scale, shiftY / scale, duration);
		fill(badge, duration);
		moving.push(badge);

		// The hole moves along, in units of the drawing.
		const hole = holes[shown.indexOf(badge)];
		if (!hole) continue;
		const box = rectBox(hole);
		const from: [number, number, number, number] = [box[0] + shiftX / frame.scaleX, box[1] + shiftY / frame.scaleY, box[2], box[3]];
		resize(hole, from, box, duration);
	}

	stackFromMiddle(moving, duration);
};
