// Which series need a cover under each reference line: those whose colour has too little contrast with that line, where the
// background colour has more. A line with a colour of its own (by its class) is measured in that colour.
import { surfaceOf } from "../../js/colour/colour";
import { contrastOf, methodOf } from "../../js/colour/core/methods";
import { type Colour, rgbOf } from "../../js/colour/core/rgb";

/** Per line, per series, whether the line over its columns is in the background colour; `fills` are the colours of the series as seen. */
export const coverNeeds = (figure: HTMLElement, svg: SVGSVGElement, fills: Colour[], classes: string[]): boolean[][] => {
	const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
	svg.append(probe);
	const method = methodOf(figure);
	const surface = surfaceOf(figure).slice(0, 3);

	const needs = classes.map((own) => {
		probe.setAttribute("class", `tablechart-reference ${own}`.trim());
		const ink = rgbOf(getComputedStyle(probe).stroke).slice(0, 3);

		return fills.map((fill) => {
			const contrast = contrastOf(method, ink, fill);
			return contrast < method.thin && contrastOf(method, surface, fill) > contrast;
		});
	});

	probe.remove();
	return needs;
};
