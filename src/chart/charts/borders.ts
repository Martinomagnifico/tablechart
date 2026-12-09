// The borders of columns and bars whose colour has too little contrast: a line inside each side, as scene marks that move with their box.
import { over } from "../colour/core/rgb";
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

	/** It starts away from the baseline, as a step of a waterfall, so it has a border where it starts too. */
	floats?: boolean;
}

export interface BorderAsk {
	across: boolean;

	/** Per series, the colour of its border, or null for none; and the width of a border in pixels. */
	inks: (number[] | null)[];
	width: number;

	/** For a stack: one colour for its outline; the gaps between its parts keep the background colour. */
	outline?: number[] | null;

	/** Per series, its colour as seen, for the outline across a gap, which has the background behind it. */
	fills?: number[][];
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

/** Whether another part of the stack ends where this one starts, also one that is flat. */
const bottomed = (part: Part, parts: Part[]): boolean =>
	parts.some((other) => other !== part && other.row === part.row && other.place === part.place && Math.abs(other.to - part.from) < 0.5);

const shown = (part: Part | undefined): part is Part => !!part && part.opacity > 0 && Math.abs(part.to - part.from) > 0.5;

const segment = (key: string, ink: number[], row: number, opacity: number, across: boolean, [v1, c1, v2, c2]: Line): Segment => {
	const [x1, y1, x2, y2] = across ? [v1, c1, v2, c2] : [c1, v1, c2, v2];
	return { kind: "segment", key, class: "tablechart-border", style: "", ink, row, opacity, x1, y1, x2, y2 };
};

/**
 * The outline across the gap above a part, so the outline has no holes: a see-through outline over the background would look
 * different there, so it is opaque, in the mean of what it looks like over the two parts.
 */
const bridgesOf = (part: Part, above: Part | undefined, ink: number[], ask: BorderAsk, sides: number[], end: number): Segment[] => {
	const seen = (series: number) => over(ink, ask.fills?.[series] ?? [0, 0, 0]);
	const [lower, upper] = [seen(part.series), seen(above?.series ?? part.series)];
	const mean = lower.slice(0, 3).map((value, channel) => (value + upper[channel]) / 2);
	const opacity = shown(part) && shown(above) ? part.opacity : 0;
	return sides.map((place, index) => segment(`border|${part.series}|${part.row}|bridge${index}`, mean, part.row, opacity, ask.across, [end, place, part.to, place]));
};

/**
 * Side by side, a part with a border colour has a closed line inside it, apart from its base on the baseline (a step of a waterfall has one). In a stack, the outline goes
 * round all parts in one colour, as in the published library.
 */
export const bordersOf = (parts: Part[], ask: BorderAsk): Segment[] =>
	parts.flatMap((part): Segment[] => {
		const stacked = ask.outline !== undefined;
		const ink = stacked ? ask.outline : ask.inks[part.series];
		const [below, above] = [touching(part, parts, "from"), touching(part, parts, "to")];
		const way = Math.sign(part.to - part.from) || -1;
		const half = ask.width / 2;
		const opacity = shown(part) ? part.opacity : 0;
		const inner = [part.place + ask.width, part.place + part.thickness - ask.width];
		if (!ink) return [];

		const end = part.to - way * part.cut;
		const [near, far] = [part.place + half, part.place + part.thickness - half];

		const lines: Record<(typeof SIDES)[number], Line> = {
			start: [part.from, near, end, near],
			end: [part.from, far, end, far],
			tip: [end - way * half, inner[0], end - way * half, inner[1]],
			base: [part.from + way * half, inner[0], part.from + way * half, inner[1]],
		};

		// In a stack, a part that goes off keeps its borders as it flattens, so the outline stays whole; the end line is on the highest part.
		const visible = (side: (typeof SIDES)[number]): number => {
			if (side === "base" && stacked) return part.floats && !bottomed(part, parts) ? part.opacity : 0;
			if (side === "base") return part.floats || shown(below) ? opacity : 0;
			if (!stacked) return opacity;
			return side === "tip" && topped(part, parts) ? 0 : part.opacity;
		};

		const borders = SIDES.map((side) => segment(`border|${part.series}|${part.row}|${side}`, ink, part.row, visible(side), ask.across, lines[side]));
		return stacked ? [...borders, ...bridgesOf(part, above, ink, ask, [near, far], end)] : borders;
	});
