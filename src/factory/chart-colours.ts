// The colours a chart measures once it is in the page, and again after a switch between light and dark: the colour of the numbers
// inside parts, the edges of parts with too little contrast, and the names at the ends of lines.
import { endNameInks, insideInks } from "./ink";
import { edgeInks, type EdgeInks } from "./edge-inks";
import { inkCss } from "./render/draw";

export interface Colours {
	inks: string[];
	edges?: EdgeInks;
	nameInks: string[];
}

export interface ColoursAsk {
	count: number;

	/** Columns or bars, which can need edges; lines and areas without a legend, which have names at their ends. */
	boxes: boolean;
	endNames: boolean;
}

export const measureColours = (figure: HTMLElement, layer: HTMLElement, svg: SVGSVGElement, { count, boxes, endNames }: ColoursAsk): Colours => ({
	inks: insideInks(figure, layer, count),
	edges: boxes ? edgeInks(figure, layer, svg, count) : undefined,
	nameInks: endNames ? endNameInks(figure, layer, count) : [],
});

/** Whether the colours that change the marks are the same: those inside parts, and the edges. */
export const sameColours = (one: Colours, other: Colours): boolean =>
	one.inks.join() === other.inks.join() && JSON.stringify(one.edges) === JSON.stringify(other.edges);

/** The square of a series in the legend gets the edge of its columns or bars; `edged` says which series have edges at all. */
export const markLegendEdges = (legend: HTMLElement | null, edges: EdgeInks | undefined, edged: (series: number) => boolean): void => {
	for (const [series, item] of Array.from(legend?.children ?? []).entries()) {
		const ink = edged(series) && edges?.inks[series];
		if (ink) (item as HTMLElement).style.setProperty("--_edge", inkCss(ink));
		else (item as HTMLElement).style.removeProperty("--_edge");
	}
};
