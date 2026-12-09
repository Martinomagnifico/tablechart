// Where the children of a figure end, for the room under its plot.

const IN_FLOW = ["static", "relative", "sticky"];

/** The bottom of an element on the screen, with its margin. `scale` is that of the figure, as CSS gives the margin unscaled. */
export const bottomOf = (element: Element, scale = 1): number =>
	element.getBoundingClientRect().bottom + Number.parseFloat(getComputedStyle(element).marginBottom) * scale;

export const inFlow = (element: Element): boolean => {
	const style = getComputedStyle(element);
	return style.display !== "none" && IN_FLOW.includes(style.position);
};
