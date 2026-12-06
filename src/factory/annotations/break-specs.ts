// A break in the scale (`data-annotation="axis-break"`): part of the scale squeezed and cut, or with neither end, only a mark on the axis.
import { cssVar } from "../../js/shared/settings";

export interface BreakSpec {
	/** Where the squeezed part starts and ends (`data-from`, `data-to`); both null for only a mark on the axis. */
	from: number | null;
	to: number | null;

	/** The share of the length the squeezed part gets (`data-size`), such as `30%`. */
	size: string | null;

	/** The cut as a zigzag (`data-mark="zigzag"`), rather than two slanted lines. */
	zigzag: boolean;

	/** The empty space of the cut from `--tablechart-break-gap`, in pixels or as a share of the width; null if not set. */
	gap?: { pixels: number } | { share: number } | null;
}

const numberOf = (spec: HTMLElement, name: string): number | null => {
	const value = Number.parseFloat(spec.getAttribute(name) ?? "");
	return Number.isFinite(value) ? value : null;
};

/** `--tablechart-break-gap` on the figure: a length in px, em or rem, or a percentage of the width. */
export const breakGapOf = (figure: HTMLElement): BreakSpec["gap"] => {
	const style = getComputedStyle(figure);
	const found = /^(\d+(?:\.\d+)?)(px|%|em|rem)$/.exec(cssVar(style, "--tablechart-break-gap"));
	if (!found) return null;

	const amount = Number(found[1]);
	if (found[2] === "%") return { share: amount / 100 };
	const font = found[2] === "em" ? style.fontSize : found[2] === "rem" ? getComputedStyle(document.documentElement).fontSize : "1";
	return { pixels: amount * Number.parseFloat(font) };
};

/** The break of a figure, if it has one; `data-at` is the old name of `data-from`. */
export const breakOf = (figure: HTMLElement): BreakSpec | null => {
	const spec = figure.querySelector<HTMLElement>(':scope > .chart-annotations > [data-annotation="axis-break"]');
	if (!spec) return null;
	return { from: numberOf(spec, "data-from") ?? numberOf(spec, "data-at"), to: numberOf(spec, "data-to"), size: spec.getAttribute("data-size"), zigzag: spec.getAttribute("data-mark") === "zigzag" };
};
