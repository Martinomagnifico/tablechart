// The colour of a number inside a bar, as in the published library: black, white or the value colours, by the contrast method of the chart.
import { adjusts, inkerOf } from "../js/colour/colour";
import { resolve } from "../js/colour/core/rgb";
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
