// What every chart along rows has around its marks: the value axis, the names of the rows with a mark at each, and the plot.
import type { Ask, Data } from "../data";
import { type Frame, NAMES_GAP } from "../frame";
import { textHeight } from "../measure";
import { type PlaceAsk, placeNumbers } from "../place/numbers";
import type { Mark, Scene, Segment, Text } from "../scene";
import { axesOf } from "./axes";
import { type Beside, NAME_GAP, namesBefore, namesUnder } from "./common";
import { slotsOf } from "../row-groups";
import { rowMarksOf } from "./row-marks";

export interface RowsAsk {
	/** Bars, with their names before them in a `gutter`; else names under the rows. */
	across: boolean;
	band: number;
	gutter: number;
	beside?: Beside;
}

export interface RowsAndAxes {
	axes: ReturnType<typeof axesOf>;
	names: Text[];
	rowMarks: Segment[];
}

export const rowsAndAxes = (frame: Frame, data: Data, ask: Ask, layer: Element, { across, band, gutter, beside }: RowsAsk): RowsAndAxes => {
	const names = across && beside ? namesBefore(data, ask, band, beside, layer) : namesUnder(data, ask, band, frame.height, frame.line, layer, frame.left, frame.nameRow);
	const slots = slotsOf(data.names.length, ask.hidden);
	const places = data.names.map((_name, row) => (across ? frame.top : frame.left) + (slots.at(row) + (slots.isOn(row) ? 0.5 : 0)) * band);
	const nameTop = frame.height - (frame.nameRow ?? textHeight(layer, "tablechart-name"));
	const gap = across ? (beside?.gap ?? NAME_GAP) : (ask.css?.nameGap ?? NAMES_GAP);
	// Beside bars, half the gap, so the tick does not touch the name; under columns, the line height of the names leaves room.
	const tick = ask.css?.tickLength ?? (across ? gap / 2 : gap);
	const [foot, edge] = across ? [gutter, gutter - tick] : [nameTop - gap, nameTop - gap + tick];
	// Around zero, as on a diverging chart, the line at zero is enough, without a line at the names.
	const rowMarks = ask.ticks === false || data.stack ? [] : rowMarksOf(frame, names, { places, foot, edge, across, opacity: 1 });
	return { axes: axesOf(frame, ask, layer, across), names, rowMarks };
};

/** The scene of `marks` in `frame`, with every number at a place where it fits, or left out. */
export const sceneIn = (frame: Frame, marks: Mark[], place: PlaceAsk): Scene => {
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	return { ...placeNumbers({ width: frame.width, height: frame.height, marks, plot }, place), needs: frame.needs, value: { atOf: frame.atOf, across: frame.across, low: frame.low, cut: frame.cut } };
};
