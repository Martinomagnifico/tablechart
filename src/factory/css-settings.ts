// The CSS variables of a figure that change its layout, read once into the Ask, so a scene does not read the page.
import { cornerOf, cssLength, heightRange } from "../js/shared/settings";
import { fillOf } from "./fit-box";

export interface CssSettings {
	/** The share of the width that the plot is high (`--_room`), if a layout sets one. */
	room?: number;

	/** The least and most height of the plot: `--tablechart-height`, `-min-height`, `-max-height` and the box it fits in. */
	heights: [number, number];

	/** The height of the plot in a box that it fills. */
	fill?: number;

	/** The widest a name before the bars may be (`--tablechart-name-max`): a share of the width, or pixels. */
	nameMax: { share: number } | { pixels: number };

	/** Half of `--tablechart-marker-size`. */
	pointRadius: number;

	/** The thickest a column or bar may be (`--tablechart-bar-max`). */
	barMax: number;

	/** The gap between two parts of a stack (`--tablechart-stack-gap`). */
	stackGap: number;

	/** The corner of a column or bar (`--tablechart-bar-radius`, else `--tablechart-corner-radius`). */
	barRadius: number;

	/** Between a legend inside the plot and the edges of the chart (`--tablechart-legend-inset`). */
	legendInset: number;

	/** The gap between slices, for a ring 500px wide (`--tablechart-slice-gap`), and their corners (`--tablechart-slice-radius`). */
	sliceGap: number;
	sliceRadius: number;
}

/** The settings without a page, such as in the tests: the defaults of factory.css. */
export const PLAIN_CSS: CssSettings = { heights: [200, Number.POSITIVE_INFINITY], nameMax: { share: 0.4 }, pointRadius: 3, barMax: 60, stackGap: 1, barRadius: 0, legendInset: 8, sliceGap: 4, sliceRadius: 0 };

const nameMaxOf = (figure: HTMLElement): CssSettings["nameMax"] => {
	const asked = getComputedStyle(figure).getPropertyValue("--tablechart-name-max").trim();
	if (/^\d+(\.\d+)?%$/.test(asked)) return { share: Number.parseFloat(asked) / 100 };
	const pixels = asked ? cssLength(figure, 1, "--tablechart-name-max", "40%") : null;
	return pixels === null ? PLAIN_CSS.nameMax : { pixels };
};

// A number without a unit, as in the published library; 0 for no gaps.
const sliceGapOf = (figure: HTMLElement): number => {
	const asked = getComputedStyle(figure).getPropertyValue("--tablechart-slice-gap").trim();
	return asked ? Number.parseFloat(asked) || 0 : PLAIN_CSS.sliceGap;
};

export const cssSettingsOf = (figure: HTMLElement): CssSettings => ({
	room: Number.parseFloat(getComputedStyle(figure).getPropertyValue("--_room")) || undefined,
	heights: heightRange(figure, 1),
	fill: fillOf(figure),
	nameMax: nameMaxOf(figure),
	pointRadius: (cssLength(figure, 1, "--tablechart-marker-size", "6px") ?? 6) / 2,
	barMax: cssLength(figure, 1, "--tablechart-bar-max", "60px") || Number.POSITIVE_INFINITY,
	stackGap: cssLength(figure, 1, "--tablechart-stack-gap", "1px") || 0,
	barRadius: cornerOf(figure, 1, "--tablechart-bar-radius"),
	legendInset: cssLength(figure, 1, "--tablechart-legend-inset", "8px") ?? 8,
	sliceGap: sliceGapOf(figure),
	sliceRadius: cornerOf(figure, 1, "--tablechart-slice-radius"),
});
