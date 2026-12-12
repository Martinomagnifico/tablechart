// The annotations an author wrote in `.chart-annotations`, read once: what each asks for, not where it goes.
import { labelMarkup } from "./label-markup";

export interface ReferenceSpec {
	/** A number, `mean` or `median`; on the value axis, or among the names if `byName` (names that are numbers). */
	asked: string;
	byName: boolean;

	/** On a scatter chart: `data-axis="y"` puts the line across the vertical axis; otherwise it is vertical on the horizontal axis. */
	yAxis: boolean;

	/** The series it counts, from 0, from `data-series`; else the first that is on. */
	series: number | null;

	/** How the line looks (`data-line`): dashed, dotted, long or dashdot; without one, a look that no other line has, while there is one. */
	look: string;

	/** The classes of the annotation, which its line and label get too, such as for a colour of its own. */
	classes: string;

	/** The label as markup (`label-markup.ts`), maybe with `{value}` and text in square brackets; empty for a line without a label. */
	text: string;
}

/** The looks of a line, in the order lines without one of their own get them. */
export const LOOKS = ["dashed", "dotted", "long", "dashdot"];

/** The reference lines of a figure, in their order there. */
export const referencesOf = (figure: HTMLElement): ReferenceSpec[] => {
	const elements = Array.from(figure.querySelectorAll<HTMLElement>(':scope > .chart-annotations > [data-annotation="reference"]'));
	const asked = elements.map((spec) => spec.getAttribute("data-line") ?? "");
	const free = LOOKS.filter((look) => !asked.includes(look));
	let next = 0;

	return elements.map((spec, index) => {
		const byName = spec.hasAttribute("data-name");
		const series = Number(spec.getAttribute("data-series"));

		return {
			asked: (spec.getAttribute(byName ? "data-name" : "data-value") ?? "").trim(),
			byName,
			yAxis: spec.getAttribute("data-axis")?.trim().toLowerCase() === "y",
			series: series >= 1 ? series - 1 : null,
			look: LOOKS.includes(asked[index]) ? asked[index] : (free[next++] ?? "dashed"),
			classes: spec.className,
			text: labelMarkup(spec),
		};
	});
};

/** The set values of the lines on the value axis, such as a target of 90, so the scale reaches them; not a mean or a median. */
export const setValuesOf = (specs: ReferenceSpec[], yAxis?: boolean): number[] =>
	specs.flatMap((spec) => {
		if (yAxis !== undefined && spec.yAxis !== yAxis) return [];
		const value = Number.parseFloat(spec.asked);
		return spec.byName || !Number.isFinite(value) ? [] : [value];
	});
