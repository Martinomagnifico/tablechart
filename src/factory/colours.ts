// A switch between light and dark changes the background behind the charts, so it is measured again; the rest follows in CSS.
import { measureSurface } from "../js/colour/colour";

const CHARTS = "figure[data-factory]";

let following = false;

// What each chart does once its background is measured again, such as choosing the colours of its numbers again.
const followers = new Set<() => void>();

/** Calls `follower` after every switch between light and dark. */
export const onScheme = (follower: () => void): void => {
	followers.add(follower);
};

/** Measures the background of every chart again after a switch: by the system, or by a class or attribute around the charts. */
export const followScheme = (): void => {
	if (following || typeof matchMedia !== "function") return;
	following = true;
	let waiting = false;

	// Once per frame, after the change.
	const later = () => {
		if (waiting) return;
		waiting = true;

		requestAnimationFrame(() => {
			waiting = false;
			for (const figure of document.querySelectorAll<HTMLElement>(CHARTS)) measureSurface(figure);
			for (const follower of followers) follower();
		});
	};

	// An element around a chart, but not a chart itself, which changes its own attributes all the time.
	const around = (node: Node): boolean =>
		node === document.documentElement || node === document.body || (node instanceof Element && !node.closest(CHARTS) && !!node.querySelector(CHARTS));

	matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later);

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
