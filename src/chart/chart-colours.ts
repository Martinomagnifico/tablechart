// The colours a chart measures once it is in the page, and again after a switch between light and dark: the colour of the numbers
// inside parts, the borders of parts with too little contrast, and the names at the ends of lines.
import { endNameInks, insideInks, overInks } from "./ink";
import { borderInks, type BorderInks } from "./border-inks";
import { coverNeeds } from "./annotations/cover-needs";
import { gridShows } from "./grid-halos";
import { inkCss } from "./render/draw";
import { SERIES_IN_CSS } from "./charts/common";
import type { OverInk } from "./scene";

export interface Colours {
	inks: string[][];

	/** Per series, the colour of a number inside a part of a row without classes, which tablechart.css gives as `--_inside-n`. */
	plainInks: string[];

	/** The same for the numbers of lines over the columns, which move to their colour. */
	over?: OverInk[][];
	borders?: BorderInks;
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

	/** Columns or bars, which can need borders, and whether lines go over them; lines and areas without a legend, which have names at their ends. */
	boxes: boolean;
	lines: ReadonlySet<number>;
	endNames: boolean;

	/** The classes of the reference lines of the chart, then of its notes, which can give a line a colour of its own. */
	references: string[];
}

export const measureColours = (figure: HTMLElement, layer: HTMLElement, svg: SVGSVGElement, { count, classes, boxes, lines, endNames, references }: ColoursAsk): Colours => {
	const inks = insideInks(figure, layer, count, classes);
	const borders = boxes ? borderInks(figure, layer, svg, count, lines) : undefined;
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
		borders,
		nameInks: endNames ? endNameInks(figure, layer, count) : [],
		covers: references.length && borders?.fills.length ? coverNeeds(figure, svg, borders.fills, references) : [],
		gridHalos: gridShows(figure, svg),
	};
};

/** Whether the colours that change the marks are the same: those inside and over parts, and the borders. */
export const sameColours = (one: Colours, other: Colours): boolean =>
	JSON.stringify([one.inks, one.over, one.borders, one.covers, one.gridHalos, one.nameInks]) === JSON.stringify([other.inks, other.over, other.borders, other.covers, other.gridHalos, other.nameInks]);

/** The square of a series in the legend gets the border of its columns or bars; `bordered` says which series have borders at all. */
export const markLegendBorders = (legend: HTMLElement | null, borders: BorderInks | undefined, bordered: (series: number) => boolean): void => {
	for (const [series, item] of Array.from(legend?.children ?? []).entries()) {
		const ink = bordered(series) && borders?.inks[series];
		if (ink) (item as HTMLElement).style.setProperty("--_border", inkCss(ink));
		else (item as HTMLElement).style.removeProperty("--_border");
	}
};
