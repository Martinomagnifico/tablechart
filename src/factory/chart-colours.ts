// The colours a chart measures once it is in the page, and again after a switch between light and dark: the colour of the numbers
// inside parts, the edges of parts with too little contrast, and the names at the ends of lines.
import { endNameInks, insideInks, overInks } from "./ink";
import { edgeInks, type EdgeInks } from "./edge-inks";
import { inkCss } from "./render/draw";
import type { OverInk } from "./scene";

export interface Colours {
	inks: string[][];

	/** The same for the numbers of lines over the columns, which move to their colour. */
	over?: OverInk[][];
	edges?: EdgeInks;
	nameInks: string[];
}

export interface ColoursAsk {
	count: number;

	/** By row, the classes of its `tr`. */
	classes: string[][];

	/** Columns or bars, which can need edges, and whether lines go over them; lines and areas without a legend, which have names at their ends. */
	boxes: boolean;
	lines: ReadonlySet<number>;
	endNames: boolean;
}

export const measureColours = (figure: HTMLElement, layer: HTMLElement, svg: SVGSVGElement, { count, classes, boxes, lines, endNames }: ColoursAsk): Colours => {
	const inks = insideInks(figure, layer, count, classes);

	return {
		inks,
		over: boxes && lines.size ? overInks(layer, inks, classes) : undefined,
		edges: boxes ? edgeInks(figure, layer, svg, count, lines) : undefined,
		nameInks: endNames ? endNameInks(figure, layer, count) : [],
	};
};

/** Whether the colours that change the marks are the same: those inside and over parts, and the edges. */
export const sameColours = (one: Colours, other: Colours): boolean =>
	JSON.stringify([one.inks, one.over, one.edges]) === JSON.stringify([other.inks, other.over, other.edges]);

/** The square of a series in the legend gets the edge of its columns or bars; `edged` says which series have edges at all. */
export const markLegendEdges = (legend: HTMLElement | null, edges: EdgeInks | undefined, edged: (series: number) => boolean): void => {
	for (const [series, item] of Array.from(legend?.children ?? []).entries()) {
		const ink = edged(series) && edges?.inks[series];
		if (ink) (item as HTMLElement).style.setProperty("--_edge", inkCss(ink));
		else (item as HTMLElement).style.removeProperty("--_edge");
	}
};
