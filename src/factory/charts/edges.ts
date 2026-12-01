// The edges of columns and bars whose colour has too little contrast: a line inside each side, as scene marks that move with their box.
import type { Segment } from "../scene";

export interface Part {
	series: number;
	row: number;

	/** Along the value axis, in pixels: where the part starts and ends without its cut, and the cut that keeps it apart from the next. */
	from: number;
	to: number;
	cut: number;

	/** Across the value axis: where the part starts and how thick it is. */
	place: number;
	thickness: number;
	opacity: number;
}

export interface EdgeAsk {
	across: boolean;

	/** Per series, the colour of its edge, or null for none; and the width of an edge in pixels. */
	inks: (number[] | null)[];
	width: number;

	/** For a stack: one colour for its outline, and per pair of series the colour of the line in the gap between their parts. */
	outline?: number[] | null;
	dividers?: number[][][];
}

const SIDES = ["start", "end", "tip", "base"] as const;

type Line = [number, number, number, number];

/** Another part of the same stack that ends where this one starts, or starts where it ends. */
const touching = (part: Part, parts: Part[], end: "from" | "to"): Part | undefined => {
	const other = end === "from" ? "to" : "from";
	return parts.find((next) => next !== part && next.row === part.row && next.place === part.place && Math.abs(next.to - next.from) > 0.5 && Math.abs(next[other] - part[end]) < 0.5);
};

/** Whether a part higher in the stack starts where this one ends, also one that is flat, such as one that is off. */
const topped = (part: Part, parts: Part[]): boolean =>
	parts.some((other) => other.series > part.series && other.row === part.row && other.place === part.place && Math.abs(other.from - part.to) < 0.5);

/** The part right under this one in its stack, also a flat one, such as one that is off. */
const flatUnder = (part: Part, parts: Part[]): Part | undefined =>
	parts
		.filter((other) => other.series < part.series && other.row === part.row && other.place === part.place && Math.abs(other.to - part.from) < 0.5)
		.sort((first, second) => second.series - first.series)[0];

const shown = (part: Part | undefined): part is Part => !!part && part.opacity > 0 && Math.abs(part.to - part.from) > 0.5;

const segment = (key: string, ink: number[], width: number, row: number, opacity: number, across: boolean, [v1, c1, v2, c2]: Line): Segment => {
	const [x1, y1, x2, y2] = across ? [v1, c1, v2, c2] : [c1, v1, c2, v2];
	return { kind: "segment", key, class: "tf-edge", style: `--_edge-width: ${width}px;`, ink, row, opacity, x1, y1, x2, y2 };
};

/**
 * Side by side, a part with an edge colour has a closed line inside it, apart from its base on the baseline. In a stack, the outline goes
 * round all parts in one colour, and each gap has one line, in a colour with enough contrast with both parts.
 */
export const edgesOf = (parts: Part[], ask: EdgeAsk): Segment[] =>
	parts.flatMap((part): Segment[] => {
		const stacked = ask.outline !== undefined;
		const ink = stacked ? ask.outline : ask.inks[part.series];
		const [below, above] = [touching(part, parts, "from"), touching(part, parts, "to")];
		const way = Math.sign(part.to - part.from) || -1;
		const half = ask.width / 2;
		const opacity = shown(part) ? part.opacity : 0;
		const inner = [part.place + ask.width, part.place + part.thickness - ask.width];
		const marks: Segment[] = [];

		// The line in the gap under this part, as wide as the gap or the edge: in the colour of the background where that is enough. It goes
		// down with a part under it that flattens, onto the baseline; a part that flattens keeps its own until it is flat, then one is left.
		const lower = below ?? flatUnder(part, parts);
		const divider = lower && ask.dividers?.[lower.series]?.[part.series];
		if (stacked && lower && divider) {
			const middle = part.from - (way * lower.cut) / 2;
			const line: Line = [middle, inner[0], middle, inner[1]];
			marks.push({ ...segment(`edge|${part.series}|${part.row}|divider`, divider, Math.max(lower.cut, ask.width), part.row, opacity, ask.across, line), sharp: true });
		}

		if (!ink) return marks;

		// In a stack, the sides reach over the gap to the part above, so the outline has no breaks.
		const end = stacked && shown(above) ? part.to : part.to - way * part.cut;
		const [near, far] = [part.place + half, part.place + part.thickness - half];

		const lines: Record<(typeof SIDES)[number], Line> = {
			start: [part.from, near, end, near],
			end: [part.from, far, end, far],
			tip: [end - way * half, inner[0], end - way * half, inner[1]],
			base: [part.from + way * half, inner[0], part.from + way * half, inner[1]],
		};

		// In a stack, a part that goes off keeps its edges as it flattens, so the outline stays whole; the end line is on the highest part.
		const visible = (side: (typeof SIDES)[number]): number => {
			if (side === "base") return stacked || !shown(below) ? 0 : opacity;
			if (!stacked) return opacity;
			return side === "tip" && topped(part, parts) ? 0 : part.opacity;
		};

		return [...marks, ...SIDES.map((side) => segment(`edge|${part.series}|${part.row}|${side}`, ink, ask.width, part.row, visible(side), ask.across, lines[side]))];
	});
