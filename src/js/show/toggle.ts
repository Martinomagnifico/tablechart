// A legend with toggles: a click, Enter or Space on a name turns its series off or on again.
import { build, unbuild } from "../build/build";
import { CATEGORIES_CLASS, type Config, NAME_CLASS, SHOWN_CLASS, VIEWBOX_WIDTH } from "../config";
import { holdLegend, legendSpotOf, releaseLegend } from "../layout/legend-place";
import { sizeOf } from "../layout/measure";
import { animated } from "../shared/settings";
import type { ChartState } from "../types";
import { morph, snapshot } from "./morph";
import { stepTo } from "./steps";

/** The series of a chart that are turned off, by their place in the table. */
export const seriesOff = (state: ChartState): Set<number> => new Set(state.series.flatMap((one, index) => (one.off ? [index] : [])));

/** The series that are off after series `series` is pressed, or null if it is the last one on, which stays on. */
export const toggled = (off: ReadonlySet<number>, series: number, count: number): Set<number> | null => {
	const next = new Set(off);

	if (next.has(series)) next.delete(series);
	else next.add(series);

	return next.size < count ? next : null;
};

// A name in a legend, or a slice in the key of a donut or pie.
const NAMES = `:is(.${NAME_CLASS}, .${CATEGORIES_CLASS} > span)[role="button"]`;

const nameOf = (event: Event): HTMLElement | null => {
	const target = event.target as Element | null;
	return target?.closest?.<HTMLElement>(`${NAMES}:not([aria-disabled="true"])`) ?? null;
};

const seriesOf = (name: HTMLElement): number => Number(name.dataset.series) - 1;

/**
 * Listens for presses on the names; the function it returns stops listening. A name of a group, such as in the legend of a scatter
 * chart, goes to `pressGroup`.
 */
export const listenToLegend = (figure: HTMLElement, press: (series: number) => void, pressGroup?: (group: string) => void): (() => void) => {
	const pressed = (name: HTMLElement) => {
		if (name.dataset.group !== undefined) pressGroup?.(name.dataset.group);
		else press(seriesOf(name));
	};

	const click = (event: MouseEvent) => {
		const name = nameOf(event);
		if (name && figure.contains(name)) pressed(name);
	};

	const key = (event: KeyboardEvent) => {
		const name = nameOf(event);
		if (!name || (event.key !== "Enter" && event.key !== " ")) return;
		// The key is for the name, not for the page's own keys, such as Space for the next slide in a deck.
		event.preventDefault();
		event.stopPropagation();
		pressed(name);
	};

	// Safari shows a selection on a quick second press, also with user-select: none.
	const quickPress = (event: MouseEvent) => {
		const target = event.target as Element | null;
		if (event.detail > 1 && target?.closest?.(NAMES)) event.preventDefault();
	};

	figure.addEventListener("click", click);
	figure.addEventListener("keydown", key);
	figure.addEventListener("mousedown", quickPress);

	return () => {
		figure.removeEventListener("click", click);
		figure.removeEventListener("keydown", key);
		figure.removeEventListener("mousedown", quickPress);
	};
};

/** The legend is made again, so the focus goes to the new name of the series or group that was pressed. */
export const focusName = (figure: HTMLElement, series: number | string): void => {
	const names = figure.querySelectorAll<HTMLElement>(NAMES);
	const named = [...names].find((name) => (typeof series === "string" ? name.dataset.group === series : name.dataset.series === String(series + 1)));
	// Without a scroll: the name is where it was clicked, and Safari would otherwise scroll the page a little.
	named?.focus({ preventScroll: true });
};

// The chart built again with `off` and `groupsOff`; the marks that stay move from where they were. See `toggleSeries`.
const rebuild = (
	state: ChartState,
	config: Config,
	off: ReadonlySet<number>,
	groupsOff: ReadonlySet<string>,
	pressed: number | string,
	place: (next: ChartState, shown: boolean) => void,
	kind: string | null
): ChartState | null => {
	const shown = state.figure.classList.contains(SHOWN_CLASS);
	const before = shown && animated(state.figure, config) && !matchMedia("(prefers-reduced-motion: reduce)").matches ? snapshot(state) : null;
	// In layout pixels, from the width of the plot: a slide deck can scale the chart, and when an axis goes the plot gets wider.
	const pixels = ((state.svg.viewBox.baseVal?.height ?? 0) * state.plot.clientWidth) / VIEWBOX_WIDTH;
	const figureWidth = state.figure.clientWidth;

	// While the old chart goes and the new one is not rendered yet, the page is shorter for a moment; scrolled to its end, the
	// browser would scroll it back. The scroll is put back once the new chart is rendered, before anything is painted.
	const scroll = [window.scrollX, window.scrollY];

	const next = build(state.figure, config, kind, off, groupsOff);
	if (!next) return null;

	if (pixels) next.keptHeight = { pixels, figureWidth };

	// A label of a reference line stays at the end of its line it had: a click does not send it to the other side.
	next.keptEnds = { ends: state.annotations.map(({ badge }) => (badge instanceof HTMLElement ? badge.dataset.end : undefined)), figureWidth };

	// The names beside bars keep their room, so the bars do not move when rows with long names leave.
	const widest = Math.max(state.keptNames ?? 0, ...state.categories.filter((name) => !name.hidden).map((name) => sizeOf(name).width));
	if (widest > 0) next.keptNames = widest;
	unbuild(state);
	stepTo(next, state.step, true);

	// A legend inside the chart stays where it is, so the name that was pressed stays under the pointer: in its corner, with the old
	// scale if the new one would take that corner; or below the chart, also if a corner is free now.
	const spot = legendSpotOf(state, config);
	if (spot) holdLegend(next.figure, spot);
	place(next, shown);

	if (spot && spot !== "below" && legendSpotOf(next, config) !== spot && state.measured) {
		next.agreed = { ...state.measured };
		place(next, shown);
	}

	releaseLegend(next.figure);
	if (window.scrollX !== scroll[0] || window.scrollY !== scroll[1]) window.scrollTo(scroll[0], scroll[1]);

	if (before) morph(before, next);
	focusName(next.figure, pressed);
	return next;
};

/**
 * The chart built again with series `series` turned off or on. `place` lays out the new chart and is told if the old one was shown;
 * then the marks that stay move from where they were. Null if nothing changes, as for the last series that is on.
 */
export const toggleSeries = (
	state: ChartState,
	config: Config,
	series: number,
	place: (next: ChartState, shown: boolean) => void,
	kind: string | null = null
): ChartState | null => {
	const wanted = toggled(seriesOff(state), series, state.series.length);
	return wanted && rebuild(state, config, wanted, state.groupsOff ?? new Set(), series, place, kind);
};

/** The same for group `group`, such as in the legend of a scatter chart. Null if nothing changes, as for the last group that is on. */
export const toggleGroup = (
	state: ChartState,
	config: Config,
	group: string,
	place: (next: ChartState, shown: boolean) => void,
	kind: string | null = null
): ChartState | null => {
	if (!state.groupsOff) return null;
	const wanted = new Set(state.groupsOff);
	if (wanted.has(group)) wanted.delete(group);
	else wanted.add(group);

	if ((state.groups ?? []).every((one) => wanted.has(one))) return null;
	return rebuild(state, config, seriesOff(state), wanted, group, place, kind);
};
