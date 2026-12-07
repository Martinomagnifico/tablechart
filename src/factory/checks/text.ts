// Text that does not stand out enough, as in the published library: a number inside a part from that part, other text from the background.
import { LIBRARY_NAME } from "../../js/config";
import { surfaceOf } from "../../js/colour/colour";
import { methodWithWords } from "../../js/colour/contrast";
import { type Colour, over, resolve, rgbOf } from "../../js/colour/core/rgb";
import { inkOf } from "../charts/common";
import { isMuted } from "../highlight";
import { isInside, type Scene, type Text } from "../scene";

export interface TextAsk {
	names: string[];

	/** The word for a part: column or bar, and whether they are stacked; and which series have a pattern, behind a halo of their own. */
	shape: string;
	stacked: boolean;
	patterned: boolean[];
}


/** Warns once per colour, from the texts that show in `scene`: each is measured as the page draws it, in a probe of its class and style. */
export const checkTextContrast = (figure: HTMLElement, layer: HTMLElement, scene: Scene, ask: TextAsk): void => {
	const method = methodWithWords(figure);
	const surface = surfaceOf(figure);
	const probe = document.createElement("div");
	layer.append(probe);
	const faint = new Map<string, { names: string[]; contrast: number; needed: number }>();
	const inside = new Map<string, { names: string[]; contrast: number; needed: number }>();

	// The look of a text depends on its class, style and place, not its words, so many rows take one measurement.
	const looks = new Map<string, { color: string; needed: number }>();
	const lookOf = (text: Text) => {
		const key = `${text.class}|${text.style}|${text.data?.place ?? ""}`;
		const known = looks.get(key);
		if (known) return known;
		probe.className = text.class;
		probe.setAttribute("style", text.style);
		probe.toggleAttribute("data-place", false);
		if (text.data?.place) probe.setAttribute("data-place", text.data.place);
		probe.textContent = text.text;
		const style = getComputedStyle(probe);
		const look = { color: style.color, needed: method.isLarge(Number.parseFloat(style.fontSize), Number(style.fontWeight)) ? method.large : method.text };
		looks.set(key, look);
		return look;
	};
	const fills = new Map<number, Colour>();
	const fillOf = (series: number) => {
		const known = fills.get(series);
		if (known) return known;
		probe.setAttribute("style", inkOf(series));
		const fill = over(resolve(probe, "var(--_color)"), surface);
		fills.set(series, fill);
		return fill;
	};

	for (const text of scene.marks) {
		if (text.kind !== "text" || !text.opacity || !text.text.trim()) continue;
		if (text.source?.series !== undefined && isMuted(figure, text.source.series)) continue;
		const style = lookOf(text);
		const colour = rgbOf(style.color);
		const needed = style.needed;
		const series = Number(text.key.split("|")[1]);

		if (isInside(text)) {
			if (ask.patterned[series]) continue;
			const fill = fillOf(series);
			const contrast = method.measure(over(colour, fill), fill);
			if (Math.abs(contrast) >= needed) continue;
			const entry = inside.get(`${style.color}|${fill}`) ?? { names: [], contrast, needed };
			entry.names.push(`"${ask.names[text.row] ?? ""}" ("${text.text}")`);
			inside.set(`${style.color}|${fill}`, entry);
			continue;
		}

		const contrast = method.measure(over(colour, surface), surface);
		if (Math.abs(contrast) >= needed) continue;
		const entry = faint.get(style.color) ?? { names: [], contrast, needed };
		entry.names.push(`"${text.text}"`);
		faint.set(style.color, entry);
	}

	probe.remove();

	for (const { names, contrast, needed } of faint.values()) {
		console.warn(`[${LIBRARY_NAME}] The text ${names.join(", ")} has a contrast of ${method.show(contrast)} with the background. Text needs at least ${method.need(needed, contrast)} (${method.textRule}).`, figure);
	}

	const what = ask.stacked ? `${ask.shape} part` : ask.shape;

	for (const { names, contrast, needed } of inside.values()) {
		const several = names.length > 1;
		const parts = `${what}${several ? "s" : ""}`;
		console.warn(`[${LIBRARY_NAME}] The text inside the ${parts} of ${names.join(", ")} has a contrast of ${method.show(contrast)} with ${several ? "those" : "that"} ${parts}. Text needs at least ${method.need(needed, contrast)} (${method.textRule}).`, figure);
	}
};
