// A switch between light and dark changes the background behind the charts, so it is measured again; the rest follows in CSS.
import { lookOf, measureSurface } from "../js/colour/colour";

const CHARTS = "figure[data-factory]";

let following = false;

// What each chart does once its background is measured again, such as choosing the colours of its numbers again.
const followers = new Map<HTMLElement, () => void>();

// The colours of each chart at the last change, so a class around it that gives its columns another colour counts too.
const looks = new WeakMap<HTMLElement, string>();

/** Calls `follower` after every switch between light and dark, and after a change around `figure` that gives it another background. */
export const onScheme = (figure: HTMLElement, follower: () => void): void => {
	followers.set(figure, follower);
};

/** Measures the background of every chart again after a switch: by the system, or by a class or attribute around the charts. */
export const followScheme = (): void => {
	if (following || typeof matchMedia !== "function") return;
	following = true;
	let waiting = false;
	let switched = false;

	// Once per frame, after the change. A class or a transition around a chart, such as a parent that shows, only counts if
	// the background behind the chart changed.
	const later = (scheme = false) => {
		switched ||= scheme;
		if (waiting) return;
		waiting = true;

		requestAnimationFrame(() => {
			waiting = false;
			const all = switched;
			switched = false;

			for (const figure of document.querySelectorAll<HTMLElement>(CHARTS)) {
				const changed = measureSurface(figure);
				const look = lookOf(figure);
				const recoloured = looks.has(figure) && looks.get(figure) !== look;
				looks.set(figure, look);
				if (changed || all || recoloured) followers.get(figure)?.();
			}
		});
	};

	// An element around a chart, but not a chart itself, which changes its own attributes all the time.
	const around = (node: Node): boolean =>
		node === document.documentElement || node === document.body || (node instanceof Element && !node.closest(CHARTS) && !!node.querySelector(CHARTS));

	matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => later(true));

	const changed = (records: MutationRecord[]) => {
		if (records.some((record) => around(record.target))) later();
	};

	// Two observers: a second `observe` of the same element would replace the first, and then only a class on `<html>` counted.
	const roots = new MutationObserver(changed);
	for (const root of [document.documentElement, document.body]) roots.observe(root, { attributes: true });
	new MutationObserver(changed).observe(document.documentElement, { attributes: true, attributeFilter: ["class"], subtree: true });

	document.addEventListener("transitionend", (event) => {
		if (event.target instanceof Node && around(event.target)) later();
	});
};
