import { BADGE_CLASS, LIBRARY_NAME } from "../config";
import { decimalsIn, numberIn } from "../shared/format";
import type { Check, Geometry } from "../types";

/** HTML rather than SVG, so the badge grows around its text in any language. */
export const createBadge = (spec: HTMLElement, plot: HTMLElement): HTMLElement => {
	const badge = document.createElement("span");
	badge.className = BADGE_CLASS;
	badge.inert = true;

	// The author's elements are copied with their translation keys.
	if (spec.childElementCount > 0) {
		for (const child of Array.from(spec.children)) badge.appendChild(child.cloneNode(true));
	} else {
		badge.textContent = (spec.textContent || "").trim();
		const key = spec.getAttribute("data-i18n");
		if (key) badge.setAttribute("data-i18n", key);
	}

	plot.appendChild(badge);
	return badge;
};

// The text of a badge with `{value}` as it was written, per piece of text, so a new layout fills in the new value.
const templates = new WeakMap<Text, string>();

/**
 * Puts `value` in the place of `{value}` in the text of a badge, and leaves out the text in brackets if `met`, such as " of all"
 * in "Mean[ of all]: 54"; else only the brackets. False if its text has no `{value}`.
 */
export const fillLabel = (badge: HTMLElement, value: string, met = false): boolean => {
	let filled = false;
	const walker = document.createTreeWalker(badge, NodeFilter.SHOW_TEXT);

	for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
		const template = templates.get(node) ?? node.data;
		if (!template.includes("{value}") && !template.includes("[")) continue;
		templates.set(node, template);
		node.data = template.split("{value}").join(value).replace(/\[([^\]]*)\]/g, met ? "" : "$1");
		filled ||= template.includes("{value}");
	}

	return filled;
};

/** The author's number always wins; a mismatch is only reported in the console. A number without `%` may be off by its last decimal place. */
export const checkAgainst = (
	badge: HTMLElement | null,
	computed: number,
	description: string,
	geo: Geometry,
	unit = "%"
): void => {
	const text = badge?.textContent || "";
	const stated = numberIn(text);
	const margin = unit ? 0.5 : 0.5 * 10 ** -decimalsIn(text.match(/-?[\d.,]+/)?.[0] ?? "");
	const agrees = Number.isNaN(stated) ? true : Math.abs(computed - stated) <= margin + 1e-9;
	const check: Check = { label: description, computed, stated, agrees };
	geo.checks.push(check);

	if (!agrees) {
		console.warn(
			`[${LIBRARY_NAME}] An annotation reads ${stated}${unit}, but ${description} is ` +
				`${Number(computed.toFixed(2))}${unit}. The chart shows your number.`
		);
	}
};
