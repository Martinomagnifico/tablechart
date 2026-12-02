// What a screen reader gets from a chart, as in the published library: its name, and on paper its drawing as a picture.
import { tableOf } from "../../js/shared/table";

let captions = 0;

const isNamed = (element: Element): boolean => element.hasAttribute("aria-label") || element.hasAttribute("aria-labelledby");

/** The title names the figure and its table; a name of their own is kept. */
export const nameChart = (figure: HTMLElement): void => {
	const caption = figure.querySelector<HTMLElement>(":scope > figcaption");
	if (!caption) return;

	const link = (element: Element) => {
		if (!caption.id) caption.id = `tablechart-title-${++captions}`;
		element.setAttribute("aria-labelledby", caption.id);
	};

	// Not every browser names a figure after its figcaption.
	if (!isNamed(figure)) link(figure);
	const table = tableOf(figure);
	if (table && !isNamed(table) && !table.querySelector(":scope > caption")) link(table);
};

/** In a tagged PDF, the name of a figure replaces all in it, also a summary or table; so on paper only the drawing is the picture. */
export const paperRoles = (figure: HTMLElement, plot: HTMLElement, svg: SVGSVGElement, on: boolean): void => {
	const name = ["aria-labelledby", "aria-label"].find((attribute) => figure.hasAttribute(attribute));
	if (!name || (figure.hasAttribute("role") && figure.getAttribute("role") !== "group")) return;

	if (on) {
		figure.setAttribute("role", "group");
		plot.removeAttribute("aria-hidden");
		svg.setAttribute("role", "img");
		svg.setAttribute(name, figure.getAttribute(name) ?? "");
	} else {
		figure.removeAttribute("role");
		plot.setAttribute("aria-hidden", "true");
		svg.setAttribute("role", "presentation");
		svg.removeAttribute(name);
	}
};
