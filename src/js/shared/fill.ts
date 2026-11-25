// `--tablechart-height: fill`: the plot gets the height of the figure, less the title, the legend and the names around it.

const IN_FLOW = ["static", "relative", "sticky"];

/** Whether the figure asks to fill its height. */
export const fills = (figure: HTMLElement): boolean => getComputedStyle(figure).getPropertyValue("--tablechart-height").trim() === "fill";

/** The bottom of an element on the screen, with its margin. `scale` is that of the figure, as CSS gives the margin unscaled. */
export const bottomOf = (element: Element, scale = 1): number =>
	element.getBoundingClientRect().bottom + Number.parseFloat(getComputedStyle(element).marginBottom) * scale;

export const inFlow = (element: Element): boolean => {
	const style = getComputedStyle(element);
	return style.display !== "none" && IN_FLOW.includes(style.position);
};

/** The room for the plot in layout pixels, or null if the figure has no height from CSS (its content sets it). */
export const fillHeight = (figure: HTMLElement): number | null => {
	if (!fills(figure)) return null;
	const plot = figure.querySelector<HTMLElement>(":scope > .tablechart-plot");
	if (!plot) return null;

	// With the plot at no height, a figure with a height from CSS keeps it, and one without shrinks to the rest.
	const inline = plot.getAttribute("style");
	plot.style.setProperty("height", "0", "important");
	plot.style.setProperty("min-height", "0", "important");
	plot.style.setProperty("padding-top", "0", "important");

	const style = getComputedStyle(figure);
	const box = figure.getBoundingClientRect();
	// A slide deck can scale the figure. The box is on the screen, while CSS gives borders, padding and margins unscaled.
	const scale = figure.offsetHeight ? box.height / figure.offsetHeight : 1;
	const top = box.top + (Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.paddingTop)) * scale;
	const bottom = box.bottom - (Number.parseFloat(style.borderBottomWidth) + Number.parseFloat(style.paddingBottom)) * scale;
	const used = Math.max(top, ...[...figure.children].filter(inFlow).map((child) => bottomOf(child, scale)));

	if (inline === null) plot.removeAttribute("style");
	else plot.setAttribute("style", inline);

	const room = (bottom - used) / scale;
	return room >= 1 ? room : null;
};
