// `data-chart-fit` on an element with a height: its charts fit in it after a render, after a resize and when the fonts have loaded.
import { fitIn } from "../layout/fit";

const FIT_SELECTOR = "[data-chart-fit]";

const queued = new Set<HTMLElement>();
const watched = new WeakSet<HTMLElement>();
const boxes = new Set<HTMLElement>();
const heights = new WeakMap<HTMLElement, number>();

/** Once a frame per box, so the charts rendered in the same frame fit as one. */
const fitBoxSoon = (box: HTMLElement): void => {
	if (queued.has(box)) return;
	queued.add(box);

	requestAnimationFrame(() => {
		queued.delete(box);
		if (box.isConnected) fitIn(box);
	});
};

// A box that gets higher or lower fits again; the charts inside it do not change its height, as it has one from CSS.
const resizer = new ResizeObserver((entries) => {
	for (const { target, contentRect } of entries) {
		const box = target as HTMLElement;
		if (heights.get(box) === contentRect.height) continue;
		heights.set(box, contentRect.height);
		fitBoxSoon(box);
	}
});

// Text in a web font can take another height than in the fallback that was measured.
let fontsWatched = false;

const watchFonts = (): void => {
	if (fontsWatched) return;
	fontsWatched = true;
	void document.fonts?.ready.then(() => boxes.forEach((box) => box.isConnected && fitBoxSoon(box)));
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** After a chart is rendered: the box with `data-chart-fit` around it fits its charts, and keeps doing so after a resize. */
export const fitAround = (figure: HTMLElement): void => {
	const box = figure.closest<HTMLElement>(FIT_SELECTOR);
	if (!box) return;

	if (!watched.has(box)) {
		watched.add(box);
		boxes.add(box);
		resizer.observe(box);
		watchFonts();
	}

	fitBoxSoon(box);
};
