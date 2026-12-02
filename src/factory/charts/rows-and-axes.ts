// What every chart along rows has around its marks: the value axis, the names of the rows with a mark at each, and the plot.
import type { Ask, Data } from "../data";
import { type Frame, NAMES_GAP } from "../frame";
import { textHeight } from "../measure";
import { type PlaceAsk, placeNumbers } from "../place/numbers";
import type { Mark, Scene, Segment, Text } from "../scene";
import { axesOf } from "./axes";
import { NAME_GAP, namesBefore, namesUnder } from "./common";
import { rowMarksOf } from "./row-marks";

export interface RowsAsk {
	/** Bars, with their names before them in a `gutter`; else names under the rows. */
	across: boolean;
	band: number;
	gutter: number;
}

export interface RowsAndAxes {
	axes: ReturnType<typeof axesOf>;
	names: Text[];
	rowMarks: Segment[];
}

export const rowsAndAxes = (frame: Frame, data: Data, ask: Ask, layer: Element, { across, band, gutter }: RowsAsk): RowsAndAxes => {
	const names = across ? namesBefore(data, ask, band, gutter, layer) : namesUnder(data, ask, band, frame.height, frame.line, layer, frame.left);
	const places = data.names.map((_name, row) => (across ? frame.top : frame.left) + (row + 0.5) * band);
	const nameTop = frame.height - textHeight(layer, "tablechart-name");
	const [foot, edge] = across ? [gutter, gutter - NAME_GAP] : [nameTop - NAMES_GAP, nameTop];
	const rowMarks = ask.ticks === false ? [] : rowMarksOf(frame, names, { places, foot, edge, across, opacity: ask.empty ? 0 : 1 });
	return { axes: axesOf(frame, ask, layer, across), names, rowMarks };
};

/** The scene of `marks` in `frame`, with every number at a place where it fits, or left out. */
export const sceneIn = (frame: Frame, marks: Mark[], place: PlaceAsk): Scene => {
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	return placeNumbers({ width: frame.width, height: frame.height, marks, plot }, place);
};
