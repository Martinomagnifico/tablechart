// A drawn type as a chart type: the sketch of each row in a frame of rows, with the room it needs, the axes and the names.
import type { Ask, Data } from "../data";
import { type Frame, NAMES_GAP, sideways, upright } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { Mark, Scene, Text } from "../scene";
import { besideOf, tallestBeside } from "../charts/common";
import { rowsAndAxes, sceneIn } from "../charts/rows-and-axes";
import { written } from "../format";
import { slotsOf } from "../row-groups";
import type { FactoryType } from "../types/registry";
import { boundsOf } from "./bounds";
import { chartOf } from "./chart";
import { rowMarks } from "./marks";
import { largestMore, splitMore, withMore } from "./more";
import { rests } from "./rests";
import type { DrawType } from "./types";

// Between the sketch and the edge of the chart, in pixels.
const EDGE = 2;

interface Sketched {
	frame: Frame;
	band: number;
	marks: Mark[];
}

export const drawType = ({ draw, aspect, across = false, series, ...own }: DrawType): FactoryType => {
	const scene = (data: Data, ask: Ask, layer: Element): Scene => {
		const numberHeight = textHeight(layer, "tablechart-value");
		const widthOf = (text: Text) => textWidth(text.text, layer, text.class);
		const sizeOf = (text: Text): [number, number] => [widthOf(text), numberHeight];
		const beside = across ? besideOf(data, ask.width, layer, ask.css) : null;
		const slots = slotsOf(data.names.length, ask.hidden);
		const largest = largestMore(data);

		const frameOf = (room: Partial<Ask>, tallest: number): Frame =>
			beside ? sideways(data, { ...ask, ...room }, layer, beside.gutter, Math.max(tallest, tallestBeside(data, beside, layer))) : upright(data, { ...ask, aspect: aspect ?? ask.aspect, ...room }, layer);

		// Each value that shows, or at its start where it rests, faded out.
		const sketch = (frame: Frame, resting: boolean): Sketched => {
			const band = (across ? frame.bottom - frame.top : frame.right - frame.left) / Math.max(slots.count, 1);
			const chart = chartOf(frame, across, largest);

			const marks = data.values.flatMap((values, index) =>
				values.flatMap((value, row) => {
					if (value === null) return [];
					const still = resting && rests(ask, index, row);
					const x = (across ? frame.top : frame.left) + (slots.at(row) + 0.5) * band;
					const more = data.more?.values.map((column) => column[row]) ?? [];
					const sketches = draw({ name: data.names[row], value: still ? 0 : value, index: row, series: index, x, band, more }, chart);
					const text = written(value, data.formats[index]);
					const textSize: [number, number] = [textWidth(text, layer, "tablechart-value"), numberHeight];
					return rowMarks(sketches, { series: index, row, across, opacity: still ? 0 : 1, text, below: value < 0, textSize, middle: x, zero: chart.zero });
				})
			);

			return { frame, band, marks };
		};

		// A first sketch at every value, for the room it needs: above and under the plot, after it on its side, and per row.
		const first = sketch(frameOf({}, 0), false);
		const bounds = boundsOf(first.marks, sizeOf);
		const frame = first.frame;
		const floor = frame.height - (frame.nameRow ?? frame.line) - (ask.css?.nameGap ?? NAMES_GAP);
		const room: Partial<Ask> = across
			? { outerRoom: (ask.outerRoom ?? 0) + Math.max(0, bounds.right - frame.width + EDGE) }
			: { headroom: Math.max(ask.headroom ?? 0, frame.top + Math.max(0, EDGE - bounds.top)), footroom: (ask.footroom ?? 0) + Math.max(0, bounds.bottom - floor) };
		const tallest = across ? Math.max(...data.names.map((_name, row) => rowSize(first.marks, row))) : 0;
		const { frame: final, band, marks } = sketch(frameOf(room, tallest), true);

		const { axes, names, rowMarks: ticks } = rowsAndAxes(final, data, ask, layer, { across, band, gutter: beside?.gutter ?? 0, beside: beside ?? undefined });
		const texts = marks.filter((mark) => mark.kind === "text");
		const shapes = marks.filter((mark) => mark.kind !== "text");
		const all = [...axes.under, ...ticks, ...shapes, ...axes.over, ...texts, ...axes.texts, ...names];
		return sceneIn(final, all, { widthOf, line: numberHeight, whole: ask.whole });
	};

	// The crosshair of lines is upright only.
	return { build: "rows", across, crosshair: !across, read: series === undefined ? undefined : (_figure, data) => splitMore(data, series), tooltip: withMore, ...own, scene };
};

/** How high the marks of a row are on its side, so the rows get that room. */
const rowSize = (marks: Mark[], row: number): number => {
	const bounds = boundsOf(marks.filter((mark) => mark.kind !== "text" && mark.source?.row === row));
	return Number.isFinite(bounds.top) ? bounds.bottom - bounds.top : 0;
};
