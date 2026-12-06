// What a screen reader gets from a chart, as in the published library: its name, and on paper its drawing as a picture.
import { SR_CLASS } from "../../js/config";
import { tableOf } from "../../js/shared/table";

let captions = 0;

const isNamed = (element: Element): boolean => element.hasAttribute("aria-label") || element.hasAttribute("aria-labelledby");

/** The text before `node` on its line, up to the last text that is not empty. */
const textBefore = (node: Node): string => {
	let text = "";

	for (let sibling = node.previousSibling; sibling; sibling = sibling.previousSibling) {
		text = (sibling.textContent ?? "") + text;
		if (text.trim()) break;
	}

	return text.trim();
};

/** A hidden full stop before each line break in the title, so a screen reader pauses there; not after a line that ends in one. */
const pauseLines = (caption: HTMLElement): void => {
	for (const br of caption.querySelectorAll("br")) {
		if (br.previousElementSibling?.classList.contains(SR_CLASS)) continue;
		if (/[.!?:;,…]$/.test(textBefore(br))) continue;
		const stop = document.createElement("span");
		stop.className = SR_CLASS;
		stop.textContent = ". ";
		br.before(stop);
	}
};

/** The title names the figure and its table; a name of their own is kept. */
export const nameChart = (figure: HTMLElement): void => {
	const caption = figure.querySelector<HTMLElement>(":scope > figcaption");
	if (!caption) return;
	pauseLines(caption);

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
