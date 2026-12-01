// The colour of the edge of each series of columns or bars, and of the baseline, so both have enough contrast (WCAG 1.4.11).
import { adjusts, surfaceOf } from "../js/colour/colour";
import { contrastOf, type Method, methodOf } from "../js/colour/core/methods";
import { type Colour, css, over, resolve, rgbOf } from "../js/colour/core/rgb";
import { towards } from "../js/colour/core/towards";
import { inkOf } from "./charts/common";
import { dividerShade, edgeShade } from "./shade";

export interface EdgeInks {
	/** Per series, the colour of its edge, or null where its colour has enough contrast. */
	inks: (Colour | null)[];

	/** Per series, its colour as seen; and what an outline round several of them needs: the text and background colours and the method. */
	fills: Colour[];
	text: Colour;
	surface: Colour;
	method: Method | null;

	/** Per pair of series, the colour of the line between their parts in a stack: the background where the gap itself has enough contrast. */
	dividers: Colour[][];

	/** The width of an edge in pixels, and the style of a baseline that is clearer than the edges. */
	width: number;
	rule: string;
}

const NONE: EdgeInks = { inks: [], fills: [], text: [], surface: [], method: null, dividers: [], width: 0, rule: "" };

/** `--tablechart-bar-border-color` comes first; else, with autocontrast, an edge only where the contrast is too low. */
export const edgeInks = (figure: HTMLElement, layer: HTMLElement, svg: SVGSVGElement, count: number): EdgeInks => {
	const style = getComputedStyle(figure);
	// `--tablechart-bar-edge` and `-edge-width` are the names from 1.5.0.
	const setting = (name: string) => style.getPropertyValue(`--tablechart-bar-border${name}`).trim() || style.getPropertyValue(`--tablechart-bar-edge${name}`).trim();
	if (setting("") === "none") return NONE;

	const method = methodOf(figure);
	const surface = surfaceOf(figure).slice(0, 3);
	const text = rgbOf(style.color).slice(0, 3);
	const automatic = adjusts(figure, "bordercolor");
	const probe = document.createElement("span");
	layer.append(probe);
	let clearest = 0;
	const fills: Colour[] = [];

	const inks = Array.from({ length: count }, (_one, series): Colour | null => {
		probe.setAttribute("style", inkOf(series));
		const own = getComputedStyle(probe).getPropertyValue("--tablechart-bar-border-color").trim();
		const fill = over(resolve(probe, "var(--tf-ink)"), surface).slice(0, 3);
		fills.push(fill);
		const needed = automatic && contrastOf(method, fill, surface) < method.part;
		const colour = own ? resolve(probe, own).slice(0, 3) : needed ? edgeShade([fill], text, surface, method) : null;
		if (colour) clearest = Math.max(clearest, contrastOf(method, over(colour, fill), surface));
		return colour;
	});

	probe.remove();
	const dividers = fills.map((first) => fills.map((second) => (automatic ? dividerShade(first, second, surface, text, method) : surface)));
	const width = Number.parseFloat(setting("-width")) || 1;
	return { inks, fills, text, surface, method, dividers, width, rule: clearest && automatic ? ruleStyle(svg, surface, Math.max(clearest, method.text), width, figure) : "" };
};

/** The baseline at 4.5:1 (or Lc 60), at least as clear as the clearest edge and as wide, measured on a rule in the drawing. */
const ruleStyle = (svg: SVGSVGElement, surface: number[], least: number, width: number, figure: HTMLElement): string => {
	const rule = document.createElementNS("http://www.w3.org/2000/svg", "line");
	rule.setAttribute("class", "tf-rule");
	svg.append(rule);
	const style = getComputedStyle(rule);
	const opacity = Number.parseFloat(style.strokeOpacity) * Number.parseFloat(style.opacity);
	const colour = towards(surface, rgbOf(style.stroke).slice(0, 3), surface, least, methodOf(figure), opacity);
	const stroke = Math.max(Number.parseFloat(style.strokeWidth) || 1, width);
	rule.remove();
	return `--tablechart-baseline-color: ${css(colour)}; --tablechart-baseline-opacity: 1; --tablechart-baseline-width: ${stroke}px;`;
};
