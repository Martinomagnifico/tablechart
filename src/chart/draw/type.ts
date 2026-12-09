// A drawn type as a chart type: the shapes of each row in a frame of rows, with the room it needs, the axes and the names.
import type { Ask, Data } from "../data";
import { type Frame, NAMES_GAP, sideways, upright } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { Mark, Scene, Text } from "../scene";
import { besideOf, tallestBeside } from "../charts/common";
import { rowsAndAxes, sceneIn } from "../charts/rows-and-axes";
import { written } from "../format";
import { slotsOf } from "../row-groups";
import type { ChartType } from "../types/registry";
import { boundsOf } from "./bounds";
import { chartOf } from "./chart";
import { rowMarks, type Written } from "./marks";
import { largestMore, omitsMore, splitMore, withMore } from "./more";
import { onlyRows, shownRows } from "./groups";
import { rests } from "./rests";
import type { DrawType } from "./types";

// Between the shapes and the edge of the chart, in pixels.
const EDGE = 2;

// The room that the shapes can add on a side, as a share of the plot.
const MOST_ROOM = 0.5;

interface DrawnRows {
	frame: Frame;
	band: number;
	marks: Mark[];
	insides: Map<string, [number, number]>;
}

export const drawType = ({ draw, aspect, across = false, series, ...own }: DrawType): ChartType => {
	const scene = (table: Data, asked: Ask, layer: Element): Scene => {
		const rows = shownRows(table, asked);
		const data = onlyRows(table, rows);
		// Rows that are off are rows of the table, which a group does not have.
		const ask = data === table ? asked : { ...asked, hidden: undefined };
		const numberHeight = textHeight(layer, "tablechart-value");
		const widthOf = (text: Text) => textWidth(text.text, layer, text.class);
		const sizeOf = (text: Text): [number, number] => [widthOf(text), numberHeight];
		const beside = across ? besideOf(data, ask.width, layer, ask.css) : null;
		const slots = slotsOf(data.names.length, ask.hidden);
		const largest = largestMore(table);

		const frameOf = (room: Partial<Ask>, tallest: number): Frame =>
			beside ? sideways(data, { ...ask, ...room }, layer, beside.gutter, Math.max(tallest, tallestBeside(data, beside, layer)), aspect) : upright(data, { ...ask, aspect: aspect ?? ask.aspect, ...room }, layer);

		// Each value that shows, or at its start where it rests, faded out.
		const drawRows = (frame: Frame, resting: boolean): DrawnRows => {
			const band = (across ? frame.bottom - frame.top : frame.right - frame.left) / Math.max(slots.count, 1);
			const chart = chartOf(frame, across, largest);
			const insides = new Map<string, [number, number]>();

			const marks = table.values.flatMap((values, index) =>
				rows.flatMap((row, place) => {
					const value = values[row];
					if (value === null) return [];
					const still = resting && rests(ask, index, row);
					const x = (across ? frame.top : frame.left) + (slots.at(place) + 0.5) * band;
					const more = table.more?.values.map((column) => column[row]) ?? [];
					const shapes = draw({ name: table.names[row], value: still ? 0 : value, index: row, series: index, x, band, more }, chart);
					const writtenOf = (column?: number): Written | null => {
						const number = column === undefined ? value : table.more?.values[column]?.[row];
						const format = column === undefined ? table.formats[index] : table.more?.formats[column];
						if (number === null || number === undefined || !format) return null;
						const text = written(number, format);
						return { text, below: number < 0, size: [textWidth(text, layer, "tablechart-value"), numberHeight] };
					};

					return rowMarks(shapes, { series: index, row, place, across, opacity: still ? 0 : 1, written: writtenOf, middle: x, zero: chart.zero, insides, ink: ask.inks?.[index]?.[row] });
				})
			);

			return { frame, band, marks, insides };
		};

		// The shapes at every value first, for the room they need: above and under the plot, after it on its side, and per row.
		const first = drawRows(frameOf({}, 0), false);
		// Without a number that has no room, which is there faded out.
		const bounds = boundsOf(first.marks.filter((mark) => mark.opacity > 0), sizeOf);
		const frame = first.frame;
		const floor = frame.height - (frame.nameRow ?? frame.line) - (ask.css?.nameGap ?? NAMES_GAP);
		// At most a share of the plot, so a shape far outside it does not leave no plot at all.
		const most = MOST_ROOM * (across ? frame.right - frame.left : frame.bottom - frame.top);
		const extra = (past: number) => Math.min(most, Math.max(0, past));
		const room: Partial<Ask> = across
			? { outerRoom: (ask.outerRoom ?? 0) + extra(bounds.right - frame.width + EDGE) }
			: { headroom: Math.max(ask.headroom ?? 0, frame.top + extra(EDGE - bounds.top)), footroom: (ask.footroom ?? 0) + extra(bounds.bottom - floor) };
		const tallest = across ? Math.max(...rows.map((row) => rowSize(first.marks, row))) : 0;
		const { frame: final, band, marks, insides } = drawRows(frameOf(room, tallest), true);

		const { axes, names, rowMarks: ticks } = rowsAndAxes(final, data, ask, layer, { across, band, gutter: beside?.gutter ?? 0, beside: beside ?? undefined });
		const texts = marks.filter((mark) => mark.kind === "text");
		const shapes = marks.filter((mark) => mark.kind !== "text");
		const all = [...axes.under, ...ticks, ...shapes, ...axes.over, ...texts, ...axes.texts, ...names];
		return insideWhereLeftOut(sceneIn(final, all, { widthOf, line: numberHeight, whole: ask.whole }), insides);
	};

	// The crosshair of lines is upright only.
	return { build: "rows", across, crosshair: !across, read: series === undefined ? undefined : (_figure, data) => splitMore(data, series), tooltip: withMore, omits: omitsMore, ...own, scene };
};

/** A number that has no room at its other places goes inside its circle, if it asked for that. */
const insideWhereLeftOut = (scene: Scene, insides: Map<string, [number, number]>): Scene => {
	if (!insides.size) return scene;

	const marks = scene.marks.map((mark): Mark => {
		const inside = mark.kind === "text" && !mark.opacity && insides.get(mark.key);
		return inside ? { ...mark, x: inside[0], y: inside[1], opacity: 1, places: undefined, data: { ...mark.data, place: "inside" } } : mark;
	});

	return { ...scene, marks };
};

/** How high the marks of a row are on its side, so the rows get that room. */
const rowSize = (marks: Mark[], row: number): number => {
	const bounds = boundsOf(marks.filter((mark) => mark.kind !== "text" && mark.source?.row === row));
	return Number.isFinite(bounds.top) ? bounds.bottom - bounds.top : 0;
};
