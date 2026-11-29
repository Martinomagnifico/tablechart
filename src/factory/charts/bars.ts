// Columns and bars, side by side or stacked: a box per value, its number at its end, and the names of the rows.
import { type Ask, type Data, levelsOf } from "../data";
import { type Frame, sideways, textWidth, upright } from "../frame";
import type { Box, Mark, Scene, Text } from "../scene";
import { inkOf, namesBefore, namesUnder, numberText, textMark } from "./common";

// The share of a band that a group of bars, or a stack, takes.
const GROUP = 0.7;
const STACK = 0.6;

/** A box from one place on the value axis to another, at `place` across it; sideways for bars. */
const boxOf = (across: boolean, frame: Frame, from: number, to: number, place: number, thickness: number) => {
	const [start, end] = [frame.at(from), frame.at(to)];
	const [low, size] = [Math.min(start, end), Math.abs(end - start)];
	return across ? { x: low, y: place, width: size, height: thickness } : { x: place, y: low, width: thickness, height: size };
};

/** The middle of the end of a box, a little past it, for its number. */
const pastEnd = (across: boolean, frame: Frame, value: number, middle: number, width: number): [number, number] =>
	across ? [frame.at(value) + 6 + width / 2, middle] : [middle, frame.at(value) - frame.line * 0.6];

export const barScene = (data: Data, ask: Ask, layer: Element, across: boolean): Scene => {
	const gutter = across ? Math.max(...data.names.map((name) => textWidth(name, layer))) + 12 : 0;
	const frame = across ? sideways(data, ask, layer, gutter) : upright(data, ask, layer);
	const band = (across ? frame.height : frame.width - gutter) / data.names.length;
	const levels = levelsOf(data, ask, frame.low);
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) ? [] : [series]));
	const thickness = ask.stacked ? band * STACK : (band * GROUP) / Math.max(on.length, 1);
	const boxes: Box[] = [];
	const texts: Text[] = [];

	// Side by side, a bar that is off has no thickness, at the place where the bars around it meet.
	const placeOf = (series: number, row: number): number => {
		const start = (across ? 0 : gutter) + row * band;
		if (ask.stacked) return start + (band - thickness) / 2;
		return start + (band * (1 - GROUP)) / 2 + on.filter((other) => other < series).length * thickness;
	};

	data.values.forEach((values, series) =>
		values.forEach((value, row) => {
			const { from, to } = levels[series][row];
			const off = ask.off.has(series);
			const place = placeOf(series, row);
			const size = off && !ask.stacked ? 0 : thickness;
			// Side by side, a bar that is off also fades as it sinks; in a stack, a part lies on the one under it.
			const opacity = off && !ask.stacked ? 0 : 1;
			boxes.push({ kind: "box", key: `bar|${series}|${row}`, class: "tf-box", style: inkOf(series), row, opacity, ...boxOf(across, frame, from, to, place, size) });

			// Side by side, each number is at the end of its bar; in a stack, inside its part, if it fits.
			const text = numberText(value ?? 0);
			const width = textWidth(text, layer);
			const middle = place + size / 2;
			const length = Math.abs(frame.at(to) - frame.at(from));
			const fits = ask.stacked ? length > (across ? width + 8 : frame.line) : true;
			const shown = value !== null && !off && !ask.empty && fits;
			const [x, y] = ask.stacked ? (across ? [frame.at((from + to) / 2), middle] : [middle, frame.at((from + to) / 2)]) : pastEnd(across, frame, to, middle, width);
			texts.push(textMark(`value|${series}|${row}`, row, x, y, text, shown ? 1 : 0, ask.stacked ? "--tf-inside: 1;" : ""));
		})
	);

	// A stack has its total past its end.
	if (ask.stacked) {
		data.names.forEach((_name, row) => {
			const total = Math.max(0, ...on.map((series) => levels[series][row].to));
			const text = numberText(on.reduce((sum, series) => sum + (data.values[series][row] ?? 0), 0));
			const [x, y] = pastEnd(across, frame, total, placeOf(0, row) + thickness / 2, textWidth(text, layer));
			texts.push(textMark(`total|${row}`, row, x, y, text, ask.empty ? 0 : 1));
		});
	}

	const names = across ? namesBefore(data, ask, band, gutter, layer) : namesUnder(data, ask, band, frame.height, frame.line);
	const marks: Mark[] = [...boxes, ...texts, ...names];
	return { width: frame.width, height: frame.height, marks };
};
