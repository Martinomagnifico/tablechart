// A break in the scale (`data-annotation="axis-break"`): part of the scale squeezed and cut, or with neither end, only a mark on the axis.

export interface BreakSpec {
	/** Where the squeezed part starts and ends (`data-from`, `data-to`); both null for only a mark on the axis. */
	from: number | null;
	to: number | null;

	/** The share of the length the squeezed part gets (`data-size`), such as `30%`. */
	size: string | null;

	/** The cut as a zigzag (`data-mark="zigzag"`), rather than two slanted lines. */
	zigzag: boolean;
}

const numberOf = (spec: HTMLElement, name: string): number | null => {
	const value = Number.parseFloat(spec.getAttribute(name) ?? "");
	return Number.isFinite(value) ? value : null;
};

/** The break of a figure, if it has one; `data-at` is the old name of `data-from`. */
export const breakOf = (figure: HTMLElement): BreakSpec | null => {
	const spec = figure.querySelector<HTMLElement>(':scope > .chart-annotations > [data-annotation="axis-break"]');
	if (!spec) return null;
	return { from: numberOf(spec, "data-from") ?? numberOf(spec, "data-at"), to: numberOf(spec, "data-to"), size: spec.getAttribute("data-size"), zigzag: spec.getAttribute("data-mark") === "zigzag" };
};
