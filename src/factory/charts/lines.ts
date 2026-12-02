// Lines and areas, side by side or stacked: per series an area, a line along its top, a point per row and its number.
import { markerOf } from "../../js/draw/markers";
import { type Ask, type Data, levelsOf } from "../data";
import { upright } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { Mark, Point, Run, Scene, Text } from "../scene";
import { inkOf, textMark } from "./common";
import { type LineLook, lineOf, NUMBER_GAP, pointNumberOf, pointOf, radiusOf, revealOf, turnAt } from "./line-marks";
import { rowsAndAxes, sceneIn } from "./rows-and-axes";
import { drawnLine } from "./line-shape";
import type { LinePath } from "../place/obstacles";
import { type MiddleAsk, middleOf } from "./stack-numbers";
import { written } from "../format";
import { compactRuns, lineGroupSizeOf } from "./compact";
import { dashOf } from "../line-styles";
import { numberSides, type Side } from "./line-numbers";
import { AUTO } from "../values/pick";
import { lineImportance } from "../values/importance";
import { endNamesOf, lastOf, NAME_ROOM } from "./end-names";

// Between the last number of a line and its name.
const END_GAP = 6;

// Points need this many times their radius between two rows, else they are left out.
const POINTS_APART = 3;


/** Where zero is in an area side by side, as a share of its height from its top: 1 if all of it is above zero. */
const fadeOf = (tops: number[], gaps: boolean[], baseline: number): number => {
	const ys = [baseline, ...tops.filter((_top, row) => !gaps[row])];
	const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
	return bottom > top ? (baseline - top) / (bottom - top) : 1;
};

/** A series that shows only its important numbers has only the points of those. */
const withoutBarePoints = (scene: Scene): Scene => {
	const texts = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.key.startsWith("value|"));
	const keyed = new Set(texts.flatMap((text) => (text.keyed ? [text.source?.series] : [])));
	const numbered = new Set(texts.flatMap((text) => (text.opacity > 0 ? [text.key.replace("value|", "point|")] : [])));
	const bare = (mark: Mark): boolean => mark.kind === "point" && mark.opacity > 0 && keyed.has(mark.source?.series) && !numbered.has(mark.key);
	return { ...scene, marks: scene.marks.map((mark) => (bare(mark) ? { ...mark, opacity: 0 } : mark)) };
};

export const lineScene = (table: Data, ask: Ask, layer: Element, area: boolean): Scene => {
	const data = compactRuns(table, ask, lineGroupSizeOf(table.names.length, ask.width));
	// Room above the plot for a number over the highest point, as in the published library.
	const radius = radiusOf(layer);
	const numberHeight = textHeight(layer, "tablechart-value");
	const gap = NUMBER_GAP + radius - 3;
	// Without a legend, the names go at the ends of the lines, with room for the widest on the right of the plot.
	const nameWidth = (series: number) => textWidth(data.series[series].name, layer, "tablechart-end-name");
	const endRoom = ask.endNames ? data.series.reduce((widest, _one, series) => Math.max(widest, nameWidth(series)), 0) + NAME_ROOM : 0;
	// The lower of two lines has its numbers under it, with room under the baseline, as in the published library.
	const footroom = !area && !ask.stacked && data.series.length === 2 ? numberHeight + NUMBER_GAP : 0;
	const pick = ask.pick ?? AUTO;
	const widest = data.values.reduce((most, values, series) => values.reduce((wide: number, value) => Math.max(wide, value === null ? 0 : textWidth(written(value, data.formats[series]), layer, "tablechart-value")), most), 0);
	const frameFor = (room: number) => upright(data, { ...ask, headroom: numberHeight * 1.6 + 6, footroom, endRoom: room }, layer);
	const bandOf = ({ left, right }: { left: number; right: number }): number => (right - left) / data.names.length;

	// Rows too close together for their points have none; the room counts half the stroke too. A larger point lifts its number.
	const isRoomy = (band: number): boolean => band >= (radius + 1) * POINTS_APART;
	const isKeys = (band: number): boolean => pick.mode === "set" || (pick.mode === "auto" && (ask.stacked ? widest > band - 4 : !isRoomy(band)));

	// With names at the ends and only the important numbers, the last number goes between the end of its line and its name.
	const plain = frameFor(endRoom);
	const numbersAtEnd = !!ask.endNames && !ask.stacked && pick.keys.includes("last") && isKeys(bandOf(plain));
	const endGap = gap + widest + END_GAP;
	const frame = numbersAtEnd ? frameFor(endRoom + endGap) : plain;
	const band = bandOf(frame);
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	// Each series rests on the baseline: at zero, or at the foot of a scale without zero, of its own axis.
	const baseOf = (low: number, high: number) => Math.min(Math.max(0, low), high);
	// On a chart that steps, a line grows to a point that comes; the point does not rise. Not when rows are grouped, as on a long table.
	const waiting = data === table ? ask.waiting : undefined;
	const second = frame.second;
	const floorOf = (series: number) => (second && frame.atOf(series) === second.at ? baseOf(second.low, second.high) : baseOf(frame.low, frame.high));
	// A series that rises at its step rests until then, on the one under it or on the baseline.
	const risesAt = (series: number) => !!ask.grows && data.names.every((_name, row) => !!waiting?.(series, row));
	const levels = levelsOf(data, { ...ask, waiting: (series) => risesAt(series) }, floorOf);
	const areas: Run[] = [];
	const lines: Run[] = [];
	const points: Point[] = [];
	const paths: LinePath[] = [];
	const texts: Text[] = [];

	const roomy = isRoomy(band);
	const topsOf = (series: number) => levels[series].map(({ to }) => frame.atOf(series)(to));
	const bottomsOf = (series: number) => levels[series].map(({ from }) => frame.atOf(series)(from));
	const numberOf = (series: number, value: number | null) => written(value ?? 0, data.formats[series]);
	const widthOf = (series: number, value: number | null) => textWidth(numberOf(series, value), layer, "tablechart-value");

	// Side by side, each number goes above its point or below it, as in the published library.
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) || ask.stacked ? [] : [series]));
	const baseline = frame.at(baseOf(frame.low, frame.high));
	const sides = numberSides({ lines: on.map((series) => ({ ys: topsOf(series), values: data.values[series] })), area });
	const sidesOf = (series: number, row: number): Side[] => (on.includes(series) ? sides[on.indexOf(series)][row] : ["above"]);

	// In a stack, each number is in the middle of its band.
	const middles: MiddleAsk = {
		xs,
		band,
		height: numberHeight,
		tops: data.series.map((_one, series) => topsOf(series)),
		bottoms: data.series.map((_one, series) => bottomsOf(series)),
		values: data.values,
		on: data.series.flatMap((_one, series) => (ask.off.has(series) ? [] : [series])),
	};

	// With `auto`, all numbers if they fit, else the important ones.
	const onlyKeys = isKeys(band) || numbersAtEnd;

	const lastWidth = (series: number) => {
		const last = lastOf(data.values[series]);
		return last < 0 ? 0 : widthOf(series, data.values[series][last]);
	};

	const nameHeight = Math.max(textHeight(layer, "tablechart-end-name"), numbersAtEnd ? numberHeight : 0);
	const endNames = ask.endNames ? endNamesOf(data, ask, { xs, tops: topsOf, bottoms: bottomsOf, nameWidth, numberWidth: lastWidth, nameHeight, numbers: numbersAtEnd ? endGap : undefined }) : [];

	/** The number of the last row, next to the name of its line. */
	const endNumber = (series: number, number: Text): Text => {
		const name = endNames.find((one) => one.source?.series === series);
		return { ...number, x: xs[number.row] + gap + lastWidth(series) / 2, y: name?.y ?? number.y, places: undefined };
	};

	data.values.forEach((values, series) => {
		const off = ask.off.has(series);
		const style = inkOf(series);
		const keys = lineImportance(values, pick.keys, data.pinned);

		// Side by side, a series that is off fades where it is; in a stack, it lies on the one under it.
		const stay = off && !ask.stacked;

		const gaps = values.map((value) => !ask.stacked && value === null);
		const tops = topsOf(series);
		// A series that waits as a whole and rises at its step lies unseen on what is under it; else it is revealed up to where it waits.
		const rises = risesAt(series);
		const reveal = rises ? undefined : revealOf(values.length, (row) => !!waiting?.(series, row));
		const look: LineLook = { series, xs, tops, gaps, smooth: ask.smooth, style, stay, reveal };
		const line = lineOf(look, dashOf(data.series[series].line), off || rises ? 0 : 1);

		if (area) areas.push({ ...line, key: `area|${series}`, class: "tablechart-area", style, bottoms: bottomsOf(series), opacity: stay ? 0 : 1, fade: ask.stacked ? undefined : fadeOf(tops, gaps, baseline) });
		lines.push(line);
		const drawn = drawnLine(look, ask.smooth);
		if (!off && !rises) paths.push(...drawn);

		const marker = markerOf(data.series, series);

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty && !waiting?.(series, row);
			const picked = !onlyKeys || keys.has(row);
			const importance = pick.mode === "all" ? undefined : (keys.get(row) ?? null);
			points.push(pointOf(look, row, marker, radius, shown && (roomy || (onlyKeys && picked && !ask.stacked)) ? 1 : 0));

			// Side by side, a point has its number if there is room for points and for the number; in a stack, the gaps say the same.
			const text = numberOf(series, value);
			if (ask.stacked) {
				const middle = middleOf(middles, series, row, widthOf(series, value), onlyKeys);
				texts.push({ ...textMark(`value|${series}|${row}`, row, middle.x, middle.y, text, shown && picked && middle.room ? 1 : 0), anchor: [xs[row], middle.y], source: { series, row }, importance });
				return;
			}

			const lowest = area && (value ?? 0) >= 0 ? baseline : frame.bottom;
			const number = { text, sides: sidesOf(series, row), gap, width: widthOf(series, value), height: numberHeight, opacity: shown && picked ? 1 : 0, turn: turnAt(values, row), drawn, lowest };
			const placed = { ...pointNumberOf(look, row, number), importance };
			texts.push(numbersAtEnd && row === lastOf(values) ? endNumber(series, placed) : placed);
		});
	});

	texts.push(...endNames);

	const { axes, names, rowMarks } = rowsAndAxes(frame, data, ask, layer, { across: false, band, gutter: 0 });
	const marks: Mark[] = [...axes.under, ...rowMarks, ...areas, ...lines, ...axes.over, ...points, ...texts, ...axes.texts, ...names];
	const scene = sceneIn(frame, marks, { widthOf: (text) => textWidth(text.text, layer, text.class), line: numberHeight, lines: paths, onlyKeys, whole: ask.whole });
	return ask.stacked || pick.mode === "all" ? scene : withoutBarePoints(scene);
};
