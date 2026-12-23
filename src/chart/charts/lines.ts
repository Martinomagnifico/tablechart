// Lines and areas, side by side or stacked: per series an area, a line along its top, a marker per row and its number.
import { classedHeight, valueClassOf, valueHeightOf } from "../value-class";
import { markerOf } from "../draw/markers";
import { type Ask, type Data, levelsOf } from "../data";
import { upright } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { Mark, Point, Run, Scene, Text } from "../scene";
import { inkOf, textMark } from "./common";
import { flattened, levelsIn } from "./flat";
import { type LineLook, lineOf, NUMBER_GAP, pointNumberOf, pointOf, radiusOf, revealOf, turnAt } from "./line-marks";
import { rowsAndAxes, sceneIn } from "./rows-and-axes";
import { drawnLine } from "./line-shape";
import type { LinePath } from "../place/obstacles";
import { type MiddleAsk, middleOf } from "./stack-numbers";
import { written } from "../format";
import { compactRuns, lineGroupSizeOf } from "./compact";
import { numberSides, type Side } from "./line-numbers";
import { AUTO } from "../values/pick";
import { lineImportance, NOT_KEY } from "../values/importance";
import { endNamesOf, lastOf, NAME_ROOM } from "./end-names";

// The room above a line without numbers, for its width.
const NO_NUMBERS = 4;

// Between the end of a step line and its name.
const FLAT_GAP = 10;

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

/** A series that shows only its important numbers has only the markers of those. */
const withoutBarePoints = (scene: Scene): Scene => {
	const texts = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.key.startsWith("value|"));
	const keyed = new Set(texts.flatMap((text) => (text.keyed ? [text.source?.series] : [])));
	const numbered = new Set(texts.flatMap((text) => (text.opacity > 0 ? [text.key.replace("value|", "point|")] : [])));
	const bare = (mark: Mark): boolean => mark.kind === "point" && mark.opacity > 0 && keyed.has(mark.source?.series) && !numbered.has(mark.key);
	return { ...scene, marks: scene.marks.map((mark) => (bare(mark) ? { ...mark, opacity: 0 } : mark)) };
};

export const lineScene = (table: Data, ask: Ask, layer: Element, area: boolean): Scene => {
	const data = compactRuns(table, ask, lineGroupSizeOf(table.names.length, ask.width));
	// Room above the plot for a number over the highest marker, as in the published library.
	const radius = radiusOf(ask);
	const numberHeight = textHeight(layer, "tablechart-value");
	const gap = NUMBER_GAP + radius - 3;
	// Without a legend, the names go at the ends of the lines, with room for the widest on the right of the plot.
	const nameWidth = (series: number) => textWidth(data.series[series].name, layer, "tablechart-end-name");
	const endRoom = ask.endNames ? data.series.reduce((widest, _one, series) => Math.max(widest, nameWidth(series)), 0) + NAME_ROOM : 0;
	// The lower of two lines has its numbers under it, with room under the baseline, as in the published library.
	const pick = ask.pick ?? AUTO;
	// Without numbers, the plot keeps no room for them.
	const noNumbers = pick.mode === "set" && !pick.keys.length && !data.pinned?.includes(true);
	const muted = ask.muted ?? new Set<number>();
	const footroom = !noNumbers && !area && !ask.stacked && !muted.size && data.series.length === 2 ? numberHeight + NUMBER_GAP : 0;
	const widest = data.values.reduce((most, values, series) => values.reduce((wide: number, value) => Math.max(wide, value === null ? 0 : textWidth(written(value, data.formats[series]), layer, "tablechart-value")), most), 0);
	const frameFor = (room: number) => upright(data, { ...ask, openFoot: !ask.stacked, headroom: noNumbers ? NO_NUMBERS : Math.max(numberHeight, classedHeight(data, layer)) * 1.6 + 6, footroom, endRoom: Math.max(room, ask.endRoom ?? 0) }, layer);
	const bandOf = ({ left, right }: { left: number; right: number }): number => (right - left) / data.names.length;

	// Rows too close together for their markers have none; the room counts half the stroke too. A larger marker lifts its number.
	const isRoomy = (band: number): boolean => band >= (radius + 1) * POINTS_APART;
	const isKeys = (band: number): boolean => pick.mode === "set" || (pick.mode === "auto" && !ask.flat && (ask.stacked ? widest > band - 4 : !isRoomy(band)));

	// With names at the ends and only the important numbers, the last number goes between the end of its line and its name.
	const plain = frameFor(endRoom);
	const numbersAtEnd = !!ask.endNames && !ask.stacked && !ask.flat && pick.keys.includes("last") && isKeys(bandOf(plain));
	const endGap = gap + widest + END_GAP;
	const frame = numbersAtEnd ? frameFor(endRoom + endGap) : plain;
	const band = bandOf(frame);
	const xs = data.names.map((_name, row) => frame.left + (row + 0.5) * band);
	// Each series rests on the baseline: at zero, or at the foot of a scale without zero, of its own axis.
	const baseOf = (low: number, high: number) => Math.min(Math.max(0, low), high);
	// On a chart that steps, a line grows to a marker that comes; the marker does not rise. Not when rows are grouped, as on a long table.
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
	const widthOf = (series: number, row: number, value: number | null) => textWidth(numberOf(series, value), layer, valueClassOf(data, row));
	const heightOf = (row: number) => (data.classes[row]?.length ? valueHeightOf(data, row, layer) : numberHeight);

	// Side by side, each number goes above its marker or below it, as in the published library.
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) || ask.stacked || muted.has(series) ? [] : [series]));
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
		return last < 0 ? 0 : widthOf(series, last, data.values[series][last]);
	};

	const nameHeight = Math.max(textHeight(layer, "tablechart-end-name"), numbersAtEnd ? numberHeight : 0);
	const endNames = ask.endNames ? endNamesOf(data, ask, { xs: ask.flat ? xs.map((x) => x + band / 2) : xs, tops: topsOf, bottoms: bottomsOf, nameWidth, numberWidth: lastWidth, nameHeight, numbers: numbersAtEnd ? endGap : ask.flat ? FLAT_GAP : undefined }) : [];

	/** The number of the last row, next to the name of its line. */
	const endNumber = (series: number, number: Text): Text => {
		const name = endNames.find((one) => one.source?.series === series);
		return { ...number, x: xs[number.row] + gap + lastWidth(series) / 2, y: name?.y ?? number.y, places: undefined };
	};

	data.values.forEach((values, series) => {
		const off = ask.off.has(series);
		const style = inkOf(series);
		const keys = lineImportance(values, pick.mode === "all" ? AUTO.keys : pick.keys, data.pinned);

		// Side by side, a series that is off fades where it is; in a stack, it lies on the one under it.
		const stay = off && !ask.stacked;

		const gaps = values.map((value) => !ask.stacked && value === null);
		const tops = topsOf(series);
		// A series that waits as a whole and rises at its step lies unseen on what is under it; else it is revealed up to where it waits.
		const rises = risesAt(series);
		const reveal = rises ? undefined : revealOf(values.length, (row) => !!waiting?.(series, row), ask.flat);
		const look: LineLook = { series, xs, tops, gaps, smooth: ask.smooth, style, stay, reveal };
		const shaped = (run: Run): Run => (ask.flat ? flattened(run, band) : run);
		const curve = lineOf(look, data.series[series].line, off || rises ? 0 : 1);
		const line = shaped(curve);

		if (area) areas.push(shaped({ ...curve, key: `area|${series}`, class: "tablechart-area", style, bottoms: bottomsOf(series), opacity: stay ? 0 : 1, fade: ask.stacked ? undefined : fadeOf(tops, gaps, baseline) }));
		lines.push(line);
		const drawn = drawnLine(ask.flat ? { ...line, series } : look, ask.smooth && !ask.flat);
		if (!off && !rises) paths.push(...drawn);

		const marker = markerOf(data.series, series);

		// A step line has a number only where its value changes, in the middle of the rows with that value, if they are wide enough.
		const runs = ask.flat ? levelsIn(values) : null;
		const centres = runs ? runs.map(([first, last]) => (xs[first] + xs[last]) / 2) : xs;
		const starts = (row: number) => !runs || runs[row][0] === row;
		const wideEnough = (row: number, value: number | null) => !runs || widthOf(series, row, value) <= (runs[row][1] - runs[row][0] + 1) * band - 4;
		const keyIn = (row: number): number | undefined => {
			if (!runs) return keys.get(row);
			const found = [...keys].flatMap(([key, order]) => (key >= runs[row][0] && key <= runs[row][1] ? [order] : []));
			return found.length ? Math.min(...found) : undefined;
		};
		const until = (row: number) => (runs ? { until: runs[row][1] } : {});

		values.forEach((value, row) => {
			const shown = value !== null && !off && !ask.empty && !waiting?.(series, row);
			const key = keyIn(row);
			const picked = (!onlyKeys || key !== undefined) && !muted.has(series) && starts(row) && wideEnough(row, value);
			const importance = key ?? (pick.mode === "all" ? NOT_KEY + row : null);
			// A marker goes with its number where only some are shown, such as with `data-chart-values`.
			const pointed = !ask.markers && (pick.mode === "set" || (onlyKeys && !ask.stacked)) ? key !== undefined : roomy;
			points.push(pointOf(look, row, marker, radius, shown && !ask.flat && pointed ? 1 : 0));

			// Side by side, a marker has its number if there is room for markers and for the number; in a stack, the gaps say the same.
			const text = numberOf(series, value);
			if (ask.stacked) {
				const middle = middleOf(middles, series, row, widthOf(series, row, value), onlyKeys || ask.flat);
				const x = ask.flat ? centres[row] : middle.x;
				texts.push({ ...textMark(`value|${series}|${row}`, row, x, middle.y, text, shown && picked && middle.room ? 1 : 0), anchor: [centres[row], middle.y], source: { series, row }, importance, ...until(row) });
				return;
			}

			const lowest = area && (value ?? 0) >= 0 ? baseline : frame.bottom;
			const number = { text, sides: sidesOf(series, row), gap, width: widthOf(series, row, value), height: heightOf(row), opacity: shown && picked ? 1 : 0, turn: turnAt(values, row), drawn, lowest };
			const placed = { ...pointNumberOf({ ...look, xs: centres }, row, number), importance, ...until(row) };
			texts.push(numbersAtEnd && row === lastOf(values) ? endNumber(series, placed) : placed);
		});
	});

	texts.push(...endNames);

	const { axes, names, rowMarks } = rowsAndAxes(frame, data, ask, layer, { across: false, band, gutter: 0 });
	const marks: Mark[] = [...axes.under, ...rowMarks, ...areas, ...lines, ...axes.over, ...points, ...texts, ...axes.texts, ...names];
	const scene = sceneIn(frame, marks, { widthOf: (text) => textWidth(text.text, layer, text.class), line: numberHeight, lines: paths, inOrder: onlyKeys || pick.mode === "all", whole: ask.whole });
	return ask.stacked || pick.mode === "all" ? scene : withoutBarePoints(scene);
};
