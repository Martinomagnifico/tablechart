// `data-chart-fit` on a figure with a height from CSS: the chart fits in it after a build, a resize, and when the fonts have loaded.
// As a photo with `object-fit`: `fit` makes the chart smaller with its shape, in the middle; `fill` gives it the height of the figure.
import { LIBRARY_NAME } from "./config";
import { ceilingOf, setCeiling } from "./shared/ceiling";
import { debug } from "./shared/debug";
import { bottomOf, inFlow } from "./shared/flow";
import { cssVar } from "./shared/settings";

export interface Fitting {
	plot: HTMLElement;

	/** The height of its plot, without the names under it, which the ceiling is for. */
	plotHeight: () => number;

	/** Whether bars run across (bar and diverging charts): they fit by squeezing vertically at full width. */
	across?: () => boolean;

	/** Renders the chart again at once, with its ceiling as it is now. */
	again: () => void;
}

const charts = new WeakMap<HTMLElement, Fitting>();

// `data-chart-fit="fill"`: the height of the plot of each chart, so its figure is filled, whatever its aspect or its minimum.
const fills = new WeakMap<HTMLElement, number>();

// `data-chart-fit`: the width of the chart inside its figure, when it is smaller than the figure.
const widths = new WeakMap<HTMLElement, number>();

// The size of a figure its chart could not fit in, so it does not try again until the figure gets another size.
const tooSmall = new WeakMap<HTMLElement, string>();

/** The height that fills its figure, for a chart with `data-chart-fit="fill"`. */
export const fillOf = (figure: Element | null): number | undefined => (figure instanceof HTMLElement ? fills.get(figure) : undefined);

// A plot is never lower than this, in pixels, also in a figure that is too small.
const LEAST = 20;

// Each try scales the chart by what is still too much; text that wraps can need another one.
const TRIES = 4;

export const fitWith = (figure: HTMLElement, fitting: Fitting): void => {
	charts.set(figure, fitting);
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** How far the content of a figure runs past its padding: more than 0 overflows, less than 0 is room left. */
const overflowOf = (figure: HTMLElement): number => {
	const style = getComputedStyle(figure);
	const rect = figure.getBoundingClientRect();
	const scale = figure.offsetHeight ? rect.height / figure.offsetHeight : 1;
	const inner = rect.bottom - (Number.parseFloat(style.borderBottomWidth) + Number.parseFloat(style.paddingBottom)) * scale;
	const children = Array.from(figure.children).filter(inFlow);
	if (!children.length) return 0;
	return (Math.max(...children.map((child) => bottomOf(child, scale))) - inner) / scale;
};

/** The width inside the padding of the figure, which a chart that is not smaller has. */
const innerWidth = (figure: HTMLElement): number => {
	const style = getComputedStyle(figure);
	return figure.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Scales a chart from the size it has now, with its shape: the plot gets `scale` of its height, and the chart as much less wide.
 * At a scale that reaches the width of the figure, or with null, it has its natural size again.
 */
const scaleTo = (figure: HTMLElement, fitting: Fitting, scale: number | null): void => {
	const full = innerWidth(figure);
	const width = (widths.get(figure) ?? full) - fitting.plot.clientWidth * (1 - (scale ?? 1));

	if (scale === null || width >= full - 1) {
		if (!widths.has(figure) && ceilingOf(figure) === undefined) return;
		widths.delete(figure);
		figure.removeAttribute("data-fitted");
		figure.style.removeProperty("--_fit-width");
		setCeiling(figure, null);
	} else {
		widths.set(figure, width);
		figure.setAttribute("data-fitted", "");
		figure.style.setProperty("--_fit-width", `${width}px`);
		// Also under the least height of the chart, so it keeps its shape.
		setCeiling(figure, Math.max(LEAST, fitting.plotHeight() * scale));
	}

	fitting.again();
};

/** `fill`: the plot higher or lower, until the figure is full without overflowing. */
const fill = (figure: HTMLElement, fitting: Fitting): void => {
	for (let tries = 0; tries < TRIES; tries++) {
		const over = overflowOf(figure);
		if (Math.abs(over) <= 1) return;
		fills.set(figure, Math.max(LEAST, (fills.get(figure) ?? fitting.plotHeight()) - over));
		fitting.again();
	}
};

/** `fit`: the chart smaller with its shape, just enough not to overflow; with room, back to its natural size. */
const fit = (figure: HTMLElement, fitting: Fitting): void => {
	const size = `${figure.clientWidth}x${figure.clientHeight}`;
	if (tooSmall.get(figure) === size) return;
	tooSmall.delete(figure);

	for (let tries = 0; tries < TRIES; tries++) {
		const over = overflowOf(figure);
		if (over <= 1 && (over >= -1 || !widths.has(figure))) break;
		const height = fitting.plotHeight();
		if (!height) return;
		const before = fitting.plot.offsetHeight;
		scaleTo(figure, fitting, Math.max(LEAST, height - over) / height);

		// A chart that cannot get lower, such as a bar chart with many rows, keeps its width.
		if (over > 1 && fitting.plot.offsetHeight === before) {
			scaleTo(figure, fitting, null);
			break;
		}
	}

	const left = overflowOf(figure);
	if (left > 1) tooSmall.set(figure, size);
	if (debug.enabled && left > 1) console.warn(`[${LIBRARY_NAME}] This chart cannot get small enough for its figure: ${Math.round(left)}px too high.`, figure);
};

/** `fit` on a bar or diverging chart: keeps full width and lowers only the height ceiling, down to the minimum bar floor. */
const fitAcross = (figure: HTMLElement, fitting: Fitting): void => {
	const size = `${figure.clientWidth}x${figure.clientHeight}`;
	if (tooSmall.get(figure) === size) return;
	tooSmall.delete(figure);

	for (let tries = 0; tries < TRIES; tries++) {
		const over = overflowOf(figure);
		const capped = ceilingOf(figure) !== undefined;
		if (over <= 1 && (over >= -1 || !capped)) break;
		const height = fitting.plotHeight();
		if (!height) return;
		const before = fitting.plot.offsetHeight;
		setCeiling(figure, Math.max(LEAST, height - over));
		fitting.again();

		if (fitting.plot.offsetHeight === before) {
			if (over < -1) {
				setCeiling(figure, null);
				fitting.again();
			}
			break;
		}
	}

	const left = overflowOf(figure);
	if (left > 1) tooSmall.set(figure, size);
	if (debug.enabled && left > 1) console.warn(`[${LIBRARY_NAME}] This chart cannot get small enough for its figure: ${Math.round(left)}px too high.`, figure);
};

/** Fits the chart in its figure, as `data-chart-fit` asks; a chart with one height at every width keeps it. */
const fitIn = (figure: HTMLElement): void => {
	const fitting = charts.get(figure);
	if (!fitting || !fitting.plot.clientWidth || cssVar(figure, "--tablechart-height")) return;

	if (figure.getAttribute("data-chart-fit") === "fill") {
		scaleTo(figure, fitting, null);
		return fill(figure, fitting);
	}

	fills.delete(figure);
	if (fitting.across?.()) {
		if (widths.has(figure)) scaleTo(figure, fitting, null);
		return fitAcross(figure, fitting);
	}
	fit(figure, fitting);
};

// ---------------------------------------------------------------------------------------------------------------------------------

const queued = new Set<HTMLElement>();
const watched = new WeakSet<HTMLElement>();
const heights = new WeakMap<HTMLElement, number>();
const figures = new Set<HTMLElement>();

/** Once a frame per figure, after what else is rendered in that frame. */
const fitSoon = (figure: HTMLElement): void => {
	if (queued.has(figure)) return;
	queued.add(figure);

	requestAnimationFrame(() => {
		queued.delete(figure);
		if (figure.isConnected) fitIn(figure);
	});
};

let resizer: ResizeObserver | null = null;
let fontsWatched = false;

/** After a chart is rendered: a figure with `data-chart-fit` fits its chart, and keeps doing so when it gets another height. */
export const fitAround = (figure: HTMLElement): void => {
	if (!figure.hasAttribute("data-chart-fit")) return;

	resizer ??= new ResizeObserver((entries) => {
		for (const { target, contentRect } of entries) {
			if (heights.get(target as HTMLElement) === contentRect.height) continue;
			heights.set(target as HTMLElement, contentRect.height);
			fitSoon(target as HTMLElement);
		}
	});

	if (!watched.has(figure)) {
		watched.add(figure);
		figures.add(figure);
		resizer.observe(figure);
	}

	// Text in a web font can take another height than in the fallback that was measured.
	if (!fontsWatched) {
		fontsWatched = true;
		void document.fonts?.ready.then(() => figures.forEach((one) => one.isConnected && fitSoon(one)));
	}

	fitSoon(figure);
};
