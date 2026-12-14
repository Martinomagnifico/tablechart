// How thick the bars of a row are and where each one goes, as in the published library.

// One bar or a stack takes this share of its row; a group of bars this share, with this share of a bar between two bars.
export const SINGLE = 0.58;
export const GROUP = 0.7;
export const GAP = 0.15;

export interface Group {
	/** The thickness of a bar. */
	size: number;

	/** The space between two bars side by side. */
	gap: number;

	/** Where bar `index` of the bars that are on starts, from the start of its row. */
	at: (index: number) => number;
}

/** The bars of a row of `band`: `count` side by side, or one bar or stack, which takes `single` of the row. */
export const groupOf = (band: number, count: number, stacked: boolean, most: number, single = SINGLE, group = GROUP): Group => {
	const bars = stacked ? 1 : Math.max(count, 1);
	const size = bars === 1 ? Math.min(band * single, most) : Math.min((band * group) / (bars + (bars - 1) * GAP), most);
	const total = bars * size + (bars - 1) * size * GAP;
	return { size, gap: bars > 1 ? size * GAP : 0, at: (index) => (band - total) / 2 + index * size * (1 + GAP) };
};
