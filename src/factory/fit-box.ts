// `data-chart-fit` on an element with a height: its charts keep their natural height as long as they fit, and get lower just enough
// if it would overflow, as in the published library. After a build, a resize, and when the fonts have loaded.
import { LIBRARY_NAME } from "../js/config";
import { ceilingOf, setCeiling } from "../js/shared/ceiling";
import { debug } from "../js/shared/debug";
import { bottomOf, inFlow } from "../js/shared/flow";
import { cssVar } from "../js/shared/settings";

export interface Fitting {
	plot: HTMLElement;

	/** The height of its plot, without the names under it, which the ceiling is for. */
	plotHeight: () => number;

	/** Renders the chart again at once, with its ceiling as it is now. */
	again: () => void;
}

const charts = new WeakMap<HTMLElement, Fitting>();

// `data-chart-fit="fill"`: the height of the plot of each chart, so its box is filled, whatever its aspect or its minimum.
const fills = new WeakMap<HTMLElement, number>();

/** The height that fills its box, for a chart in a box with `data-chart-fit="fill"`. */
export const fillOf = (figure: Element | null): number | undefined => (figure instanceof HTMLElement ? fills.get(figure) : undefined);

// A plot is never lower than this, in pixels, also in a box that is too small.
const LEAST = 20;

// Each try lowers the charts by what is still too much; text that wraps can need a second one.
const TRIES = 4;

// Within a few pixels is the same row of the box.
const SAME_ROW = 4;

export const fitWith = (figure: HTMLElement, fitting: Fitting): void => {
	charts.set(figure, fitting);
};

/** A chart with one height at every width keeps it. */
const fixed = (figure: HTMLElement): boolean => !!cssVar(figure, "--tablechart-height");

const plotOf = (figure: HTMLElement): HTMLElement | undefined => charts.get(figure)?.plot;

/** The figures by row of the box: charts next to each other share a row, charts above each other each have one. */
const rowsOf = (figures: HTMLElement[]): HTMLElement[][] => {
	const placed = figures.map((figure) => ({ figure, top: plotOf(figure)?.getBoundingClientRect().top ?? 0 })).sort((first, second) => first.top - second.top);
	const rows: HTMLElement[][] = [];
	let rowTop = Number.NEGATIVE_INFINITY;

	for (const { figure, top } of placed) {
		if (top - rowTop >= SAME_ROW) {
			rows.push([]);
			rowTop = top;
		}
		rows[rows.length - 1].push(figure);
	}

	return rows;
};

/** How far the content of a box runs past its padding. */
const overflowOf = (box: HTMLElement): number => {
	const style = getComputedStyle(box);
	const rect = box.getBoundingClientRect();
	const scale = box.offsetHeight ? rect.height / box.offsetHeight : 1;
	const inner = rect.bottom - (Number.parseFloat(style.borderBottomWidth) + Number.parseFloat(style.paddingBottom)) * scale;
	const children = Array.from(box.children).filter(inFlow);
	if (!children.length) return 0;
	return (Math.max(...children.map((child) => bottomOf(child, scale))) - inner) / scale;
};

/** The charts in a box that fills them: higher or lower, until the box is full without overflowing. */
const fillIn = (box: HTMLElement, figures: HTMLElement[], again: (figure: HTMLElement) => void): void => {
	const rows = rowsOf(figures);

	for (let tries = 0; tries < TRIES; tries++) {
		const over = overflowOf(box);
		if (Math.abs(over) <= 1) return;

		for (const row of rows) {
			const tallest = Math.max(...row.map((figure) => fills.get(figure) ?? charts.get(figure)?.plotHeight() ?? 0));

			for (const figure of row) {
				fills.set(figure, Math.max(LEAST, tallest - over / rows.length));
				again(figure);
			}
		}
	}
};

/** Lowers the charts in `box` just enough for it not to overflow, and gives a chart its natural height back if there is room. */
const fitIn = (box: HTMLElement): void => {
	const all = [box, ...Array.from(box.querySelectorAll<HTMLElement>("figure"))];
	const figures = all.filter((figure) => charts.has(figure) && (plotOf(figure)?.clientWidth ?? 0) > 0 && !fixed(figure));
	if (!figures.length) return;
	const again = (figure: HTMLElement) => charts.get(figure)?.again();
	if (box.getAttribute("data-chart-fit") === "fill") return fillIn(box, figures, again);

	// From the natural height, so a box that got more room gives it back.
	for (const figure of figures) {
		if (ceilingOf(figure) === undefined) continue;
		setCeiling(figure, null);
		again(figure);
	}

	const rows = rowsOf(figures);

	for (let tries = 0; tries < TRIES; tries++) {
		const over = overflowOf(box);
		if (over <= 1) return;
		const before = figures.map((figure) => plotOf(figure)?.offsetHeight ?? 0);

		// Charts next to each other get one ceiling; charts above each other share what is too much.
		for (const row of rows) {
			const tallest = Math.max(...row.map((figure) => charts.get(figure)?.plotHeight() ?? 0));
			const ceiling = Math.max(0, tallest - over / rows.length);

			for (const figure of row) {
				setCeiling(figure, ceiling);
				again(figure);
			}
		}

		// A chart that cannot get lower, such as a bar chart with many rows, stays as it is.
		if (figures.every((figure, index) => (plotOf(figure)?.offsetHeight ?? 0) === before[index])) break;
	}

	const left = overflowOf(box);
	if (debug.enabled && left > 1) console.warn(`[${LIBRARY_NAME}] The charts in this box cannot get low enough: ${Math.round(left)}px too high.`, box);
};

const queued = new Set<HTMLElement>();
const watched = new WeakSet<HTMLElement>();
const heights = new WeakMap<HTMLElement, number>();
const boxes = new Set<HTMLElement>();

/** Once a frame per box, so the charts rendered in the same frame fit as one. */
const fitSoon = (box: HTMLElement): void => {
	if (queued.has(box)) return;
	queued.add(box);

	requestAnimationFrame(() => {
		queued.delete(box);
		if (box.isConnected) fitIn(box);
	});
};

let resizer: ResizeObserver | null = null;
let fontsWatched = false;

/** After a chart is rendered: the box with `data-chart-fit` around it fits its charts, and keeps doing so when it gets another height. */
export const fitAround = (figure: HTMLElement): void => {
	const box = figure.closest<HTMLElement>("[data-chart-fit]");
	if (!box) return;

	resizer ??= new ResizeObserver((entries) => {
		for (const { target, contentRect } of entries) {
			if (heights.get(target as HTMLElement) === contentRect.height) continue;
			heights.set(target as HTMLElement, contentRect.height);
			fitSoon(target as HTMLElement);
		}
	});

	if (!watched.has(box)) {
		watched.add(box);
		boxes.add(box);
		resizer.observe(box);
	}

	// Text in a web font can take another height than in the fallback that was measured.
	if (!fontsWatched) {
		fontsWatched = true;
		void document.fonts?.ready.then(() => boxes.forEach((one) => one.isConnected && fitSoon(one)));
	}

	fitSoon(box);
};
