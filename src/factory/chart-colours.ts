// The colours a chart measures once it is in the page, and again after a switch between light and dark: the colour of the numbers
// inside parts, the edges of parts with too little contrast, and the names at the ends of lines.
import { endNameInks, insideInks, overInks } from "./ink";
import { edgeInks, type EdgeInks } from "./edge-inks";
import { coverNeeds } from "./annotations/cover-needs";
import { gridShows } from "./grid-halos";
import { inkCss } from "./render/draw";
import { SERIES_IN_CSS } from "./charts/common";
import type { OverInk } from "./scene";

export interface Colours {
	inks: string[][];

	/** Per series, the colour of a number inside a part of a row without classes, which factory.css gives as `--_inside-n`. */
	plainInks: string[];

	/** The same for the numbers of lines over the columns, which move to their colour. */
	over?: OverInk[][];
	edges?: EdgeInks;
	nameInks: string[];

	/** Per reference line, then per note, per series, whether the line over its columns is in the background colour. */
	covers: boolean[][];

	/** Whether the gridlines show clearly enough for halos around the numbers they go through. */
	gridHalos: boolean;
}

export interface ColoursAsk {
	count: number;

	/** By row, the classes of its `tr`. */
	classes: string[][];

	/** Columns or bars, which can need edges, and whether lines go over them; lines and areas without a legend, which have names at their ends. */
	boxes: boolean;
	lines: ReadonlySet<number>;
	endNames: boolean;

	/** The classes of the reference lines of the chart, then of its notes, which can give a line a colour of its own. */
	references: string[];
}

export const measureColours = (figure: HTMLElement, layer: HTMLElement, svg: SVGSVGElement, { count, classes, boxes, lines, endNames, references }: ColoursAsk): Colours => {
	const inks = insideInks(figure, layer, count, classes);
	const edges = boxes ? edgeInks(figure, layer, svg, count, lines) : undefined;
	const plain = classes.findIndex((own) => !own.length);
	const plainInks = inks.map((rows) => rows[plain] ?? "");

	for (let series = 0; series < SERIES_IN_CSS; series++) {
		if (boxes && plainInks[series]) layer.style.setProperty(`--_inside-${series + 1}`, plainInks[series]);
		else layer.style.removeProperty(`--_inside-${series + 1}`);
	}

	return {
		inks,
		plainInks,
		over: boxes && lines.size ? overInks(layer, inks, classes) : undefined,
		edges,
		nameInks: endNames ? endNameInks(figure, layer, count) : [],
		covers: references.length && edges?.fills.length ? coverNeeds(figure, svg, edges.fills, references) : [],
		gridHalos: gridShows(figure, svg),
	};
};

/** Whether the colours that change the marks are the same: those inside and over parts, and the edges. */
export const sameColours = (one: Colours, other: Colours): boolean =>
	JSON.stringify([one.inks, one.over, one.edges, one.covers, one.gridHalos]) === JSON.stringify([other.inks, other.over, other.edges, other.covers, other.gridHalos]);

/** The square of a series in the legend gets the edge of its columns or bars; `edged` says which series have edges at all. */
export const markLegendEdges = (legend: HTMLElement | null, edges: EdgeInks | undefined, edged: (series: number) => boolean): void => {
	for (const [series, item] of Array.from(legend?.children ?? []).entries()) {
		const ink = edged(series) && edges?.inks[series];
		if (ink) (item as HTMLElement).style.setProperty("--_edge", inkCss(ink));
		else (item as HTMLElement).style.removeProperty("--_edge");
	}
};
