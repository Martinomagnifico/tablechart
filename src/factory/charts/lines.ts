// Lines and areas, side by side or stacked: per series an area, a line along its top, a point per row and its number.
import { markerOf } from "../../js/draw/markers";
import { cssLength } from "../../js/shared/settings";
import { type Ask, type Data, levelsOf } from "../data";
import { NAMES_GAP, textHeight, textWidth, upright } from "../frame";
import { leaveOut, POINTS_APART } from "../fit";
import type { Mark, Point, Run, Scene, Text } from "../scene";
import { inkOf, namesUnder, textMark } from "./common";
import { axesOf } from "./axes";
import { rowMarksOf } from "./row-marks";
import { type MiddleAsk, middleOf } from "./stack-numbers";
import { written } from "../format";
import { compactRuns, lineGroupSizeOf } from "./compact";
import { dashOf } from "../line-styles";
import { numberPlaces, type Place } from "./line-numbers";
import { endNamesOf, lastOf, NAME_ROOM } from "./end-names";

// Between a point and its number, in pixels, as in the published library.
const NUMBER_GAP = 7;

// The width of a point without its 2px stroke, in pixels, as in the published library: `--tablechart-marker-size`, as on a scatter chart.
const POINT = "6px";

/** The radius of a point. */
const radiusOf = (layer: Element): number => {
	const figure = layer.closest("figure");
	return (figure instanceof HTMLElement ? (cssLength(figure, 1, "--tablechart-marker-size", POINT) ?? 6) : 6) / 2;
};

export const lineScene = (table: Data, ask: Ask, layer: Element, area: boolean): Scene => {
	const data = compactRuns(table, ask, lineGroupSizeOf(table.names.length, ask.width));
	// Room above the plot for a number over the highest point, as in the published library.
	const radius = radiusOf(layer);
	const numberHeight = textHeight(layer, "tf-value");
	const gap = NUMBER_GAP + radius - 3;
	// Without a legend, the names go at the ends of the lines, with room for the widest on the right of the plot.
	const nameWidth = (series: number) => textWidth(data.series[series].name, layer, "tf-end-name");
	const endRoom = ask.endNames ? data.series.reduce((widest, _one, series) => Math.max(widest, nameWidth(series)), 0) + NAME_ROOM : 0;
	// The lower of two lines has its numbers under it, with room under the baseline, as in the published library.
	const footroom = !area && !ask.stacked && data.series.length === 2 ? numberHeight + NUMBER_GAP : 0;
	const frame = upright(data, { ...ask, headroom: numberHeight * 1.6 + 6, footroom, endRoom }, layer);
	const band = (frame.right - frame.left) / data.names.length;
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	// Each series rests on the baseline: at zero, or at the foot of a scale without zero, of its own axis.
	const baseOf = (low: number, high: number) => Math.min(Math.max(0, low), high);
	const levels = levelsOf(data, ask, (series) => (frame.second && frame.atOf(series) === frame.second.at ? baseOf(frame.second.low, frame.second.high) : baseOf(frame.low, frame.high)));
	const areas: Run[] = [];
	const lines: Run[] = [];
	const points: Point[] = [];
	const texts: Text[] = [];

	// Rows too close together for their points have none; the room counts half the stroke too. A larger point lifts its number.
	const roomy = band >= (radius + 1) * POINTS_APART;
	const topsOf = (series: number) => levels[series].map(({ to }) => frame.atOf(series)(to));

	// Side by side, each number goes above its point or below it, as in the published library.
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) || ask.stacked ? [] : [series]));
	const places = numberPlaces({
		xs,
		lines: on.map((series) => ({
			series,
			ys: topsOf(series),
			values: data.values[series],
			widths: data.values[series].map((value) => textWidth(written(value ?? 0, data.formats[series]), layer, "tf-value")),
		})),
		height: numberHeight,
		gap,
		frame: [0, 0, frame.width, frame.bottom],
		area,
		baseline: frame.at(baseOf(frame.low, frame.high)),
	});
	const placeOf = (series: number, row: number): Place | null => (on.includes(series) ? places[on.indexOf(series)][row] : "above");

	// In a stack, each number is in the middle of its band.
	const middles: MiddleAsk = {
		xs,
		band,
		height: numberHeight,
		point: radius + 1,
		tops: data.series.map((_one, series) => topsOf(series)),
		bottoms: levels.map((level, series) => level.map(({ from }) => frame.atOf(series)(from))),
		values: data.values,
		on: data.series.flatMap((_one, series) => (ask.off.has(series) ? [] : [series])),
	};

	data.values.forEach((values, series) => {
		const off = ask.off.has(series);
		const style = inkOf(series);

		// Side by side, a series that is off fades where it is; in a stack, it lies on the one under it.
		const stay = off && !ask.stacked;

		const gaps = values.map((value) => !ask.stacked && value === null);
		const at = frame.atOf(series);
		const tops = topsOf(series);
		const bottoms = levels[series].map(({ from }) => at(from));
		const run = { kind: "run" as const, row: 0, xs, tops, gaps, smooth: ask.smooth, style, stay };

		if (area) areas.push({ ...run, key: `area|${series}`, class: "tf-area", bottoms, opacity: off && !ask.stacked ? 0 : 1 });
		lines.push({ ...run, key: `line|${series}`, class: "tf-line", style: style + dashOf(data.series[series].line), bottoms: null, opacity: off ? 0 : 1 });

		const marker = markerOf(data.series, series);

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty;
			const shape = marker.shape === "none" ? "circle" : marker.shape;
			const opacity = shown && roomy && marker.shape !== "none" ? 1 : 0;
			points.push({ kind: "point", key: `point|${series}|${row}`, class: marker.open ? "tf-point tf-open" : "tf-point", style, row, x: xs[row], y: tops[row], shape, open: marker.open, size: radius, opacity, stay });

			// Side by side, a point has its number if there is room for points and for the number; in a stack, the gaps say the same.
			const text = written(value ?? 0, data.formats[series]);
			if (ask.stacked) {
				const middle = middleOf(middles, series, row, textWidth(text, layer, "tf-value"));
				texts.push(textMark(`value|${series}|${row}`, row, middle.x, middle.y, text, shown && middle.room ? 1 : 0));
				return;
			}

			const place = placeOf(series, row);
			const y = tops[row] + (place === "below" ? 1 : -1) * (gap + numberHeight / 2);
			texts.push({ ...textMark(`value|${series}|${row}`, row, xs[row], y, text, shown && roomy && place ? 1 : 0), stay });
		});
	});

	if (ask.endNames) {
		const bottomsOf = (series: number) => levels[series].map(({ from }) => frame.atOf(series)(from));
		const lastWidth = (series: number) => {
			const last = lastOf(data.values[series]);
			return last < 0 ? 0 : textWidth(written(data.values[series][last] ?? 0, data.formats[series]), layer, "tf-value");
		};
		texts.push(...endNamesOf(data, ask, { xs, tops: topsOf, bottoms: bottomsOf, nameWidth, numberWidth: lastWidth, nameHeight: textHeight(layer, "tf-end-name") }));
	}

	const axes = axesOf(frame, ask, layer, false);
	const names = namesUnder(data, ask, band, frame.height, frame.line, layer, frame.left);
	const nameTop = frame.height - textHeight(layer, "tf-name");
	const rowMarks = ask.ticks === false ? [] : rowMarksOf(frame, names, { places: xs, foot: nameTop - NAMES_GAP, edge: nameTop, across: false, opacity: ask.empty ? 0 : 1 });
	const marks: Mark[] = [...axes.under, ...rowMarks, ...areas, ...lines, ...axes.over, ...points, ...texts, ...axes.texts, ...names];
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	return leaveOut({ width: frame.width, height: frame.height, marks, plot }, (text) => textWidth(text.text, layer, text.class), textHeight(layer, "tf-value"));
};
