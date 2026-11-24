// A legend with toggles: a click, Enter or Space on a name turns its series off or on again.
import { build, unbuild } from "../build/build";
import { type Config, NAME_CLASS, SHOWN_CLASS, VIEWBOX_WIDTH } from "../config";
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

const nameOf = (event: Event): HTMLElement | null => {
	const target = event.target as Element | null;
	return target?.closest?.<HTMLElement>(`.${NAME_CLASS}[role="button"]:not([aria-disabled="true"])`) ?? null;
};

const seriesOf = (name: HTMLElement): number => Number(name.dataset.series) - 1;

/** Listens for presses on the names; the function it returns stops listening. */
export const listenToLegend = (figure: HTMLElement, press: (series: number) => void): (() => void) => {
	const click = (event: MouseEvent) => {
		const name = nameOf(event);
		if (name && figure.contains(name)) press(seriesOf(name));
	};

	const key = (event: KeyboardEvent) => {
		const name = nameOf(event);
		if (!name || (event.key !== "Enter" && event.key !== " ")) return;
		// The key is for the name, not for the page's own keys, such as Space for the next slide in a deck.
		event.preventDefault();
		event.stopPropagation();
		press(seriesOf(name));
	};

	// Safari shows a selection on a quick second press, also with user-select: none.
	const quickPress = (event: MouseEvent) => {
		const target = event.target as Element | null;
		if (event.detail > 1 && target?.closest?.(`.${NAME_CLASS}[role="button"]`)) event.preventDefault();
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

/** The legend is made again, so the focus goes to the new name of the series that was pressed. */
export const focusName = (figure: HTMLElement, series: number): void => {
	figure.querySelector<HTMLElement>(`.${NAME_CLASS}[role="button"][data-series="${series + 1}"]`)?.focus();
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
	if (!wanted) return null;
	const shown = state.figure.classList.contains(SHOWN_CLASS);
	const before = shown && animated(state.figure, config) && !matchMedia("(prefers-reduced-motion: reduce)").matches ? snapshot(state) : null;
	// In layout pixels, from the width of the plot: a slide deck can scale the chart, and when an axis goes the plot gets wider.
	const pixels = ((state.svg.viewBox.baseVal?.height ?? 0) * state.plot.clientWidth) / VIEWBOX_WIDTH;
	const figureWidth = state.figure.clientWidth;
	const next = build(state.figure, config, kind, wanted);
	if (!next) return null;

	if (pixels) next.keptHeight = { pixels, figureWidth };
	unbuild(state);
	stepTo(next, state.step, true);
	place(next, shown);
	if (before) morph(before, next);
	focusName(next.figure, series);
	return next;
};
