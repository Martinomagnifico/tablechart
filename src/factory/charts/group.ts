// How thick the bars of a row are and where each one goes, as in the published library.
import { cssLength } from "../../js/shared/settings";

// One bar or a stack takes this share of its row; a group of bars this share, with this share of a bar between two bars.
const SINGLE = 0.58;
const GROUP = 0.7;
const GAP = 0.15;

export interface Group {
	/** The thickness of a bar. */
	size: number;

	/** The space between two bars side by side. */
	gap: number;

	/** Where bar `index` of the bars that are on starts, from the start of its row. */
	at: (index: number) => number;
}

/** No bar is thicker than `--tablechart-bar-max`. */
export const barMaxOf = (figure: Element | null): number =>
	(figure instanceof HTMLElement && cssLength(figure, 1, "--tablechart-bar-max", "60px")) || Number.POSITIVE_INFINITY;

/** The bars of a row of `band`: `count` side by side, or one bar or stack. */
export const groupOf = (band: number, count: number, stacked: boolean, most: number): Group => {
	const bars = stacked ? 1 : Math.max(count, 1);
	const size = bars === 1 ? Math.min(band * SINGLE, most) : Math.min((band * GROUP) / (bars + (bars - 1) * GAP), most);
	const total = bars * size + (bars - 1) * size * GAP;
	return { size, gap: bars > 1 ? size * GAP : 0, at: (index) => (band - total) / 2 + index * size * (1 + GAP) };
};

/** The gap between two parts of a stack, `--tablechart-stack-gap`, in the colour behind the chart. */
export const stackGapOf = (figure: Element | null): number =>
	(figure instanceof HTMLElement && cssLength(figure, 1, "--tablechart-stack-gap", "1px")) || 0;
