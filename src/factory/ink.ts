// The colour of a number inside a bar, as in the published library: black, white or the value colours, by the contrast method of the chart.
import { adjusts, inkerOf, surfaceOf } from "../js/colour/colour";
import { contrastOf, methodOf } from "../js/colour/core/methods";
import { css, resolve, rgbOf } from "../js/colour/core/rgb";
import { towards } from "../js/colour/core/towards";
import { inkOf } from "./charts/common";

/** Per series, the colour of a number inside its bars; none if `data-autocontrast` leaves text colours out, so the CSS chooses. */
export const insideInks = (figure: HTMLElement, layer: HTMLElement, count: number): string[] => {
	if (!adjusts(figure, "textcolor")) return [];
	const ink = inkerOf(figure);
	const probe = document.createElement("span");
	layer.append(probe);

	const inks = Array.from({ length: count }, (_one, series) => {
		probe.setAttribute("style", inkOf(series));
		return ink(resolve(probe, "var(--tf-ink)"));
	});

	probe.remove();
	return inks;
};

/**
 * Per series, the colour of its name at the end of its line: the colour of the line, or, if that has too little contrast with
 * the background, a step towards the text colour, only as far as needed, as in the published library.
 */
export const endNameInks = (figure: HTMLElement, layer: HTMLElement, count: number): string[] => {
	if (!adjusts(figure, "textcolor")) return [];
	const method = methodOf(figure);
	const surface = surfaceOf(figure).slice(0, 3);
	const text = rgbOf(getComputedStyle(figure).color).slice(0, 3);
	const probe = document.createElement("span");
	layer.append(probe);

	const inks = Array.from({ length: count }, (_one, series) => {
		probe.setAttribute("style", inkOf(series));
		const own = resolve(probe, "var(--tf-ink)").slice(0, 3);
		return contrastOf(method, own, surface) < method.goal ? css(towards(own, text, surface, method.goal, method)) : "";
	});

	probe.remove();
	return inks;
};
