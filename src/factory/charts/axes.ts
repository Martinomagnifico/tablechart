// The frame of a chart as marks: the baseline, the gridlines, the axis with its numbers. A new scale moves them with the rest.
import type { Ask } from "../data";
import { type Frame, TICK_GAP } from "../frame";
import { textHeight, textWidth } from "../measure";
import type { Mark, Segment, Text } from "../scene";

// The short mark at each number of the axis, in pixels.
const MARK = 4;

export interface Axes {
	/** Under the marks of the chart: the gridlines. */
	under: Mark[];

	/** Over them: the baseline and the axis. */
	over: Mark[];

	texts: Text[];
}

export const line = (key: string, className: string, x1: number, y1: number, x2: number, y2: number, opacity: number): Segment => ({
	kind: "segment",
	key,
	class: className,
	style: "",
	row: 0,
	opacity,
	frame: true,
	x1,
	y1,
	x2,
	y2,
});

interface Side {
	at: (value: number) => number;
	low: number;
	high: number;
	ticks: number[];
	tickText: (value: number) => string;
	numbered: (value: number) => boolean;
}

/** An upright axis at `edge`, down to `foot` if that is lower, with a short mark and a number at each of its numbers; `key` tells the two sides apart. */
const uprightAxis = (side: Side, key: string, edge: number, foot: number, outward: number, opacity: number, layer: Element, over: Mark[], texts: Text[], scaled = true): void => {
	over.push(line(`axis${key}`, "tablechart-axis", edge, Math.max(foot, side.at(side.low)), edge, side.at(side.high), opacity));

	for (const value of side.ticks.filter(side.numbered)) {
		const place = side.at(value);
		const text = side.tickText(value);
		// A tick moves with the scale as its gridline does, but only the ticks of the scale that the gridlines follow.
		over.push({ ...line(`mark${key}|${value}`, "tablechart-axis", edge, place, edge + MARK * outward, place, opacity), tick: key, level: scaled ? value : undefined });
		const x = edge + (TICK_GAP + textWidth(text, layer, "tablechart-tick") / 2) * outward;
		texts.push({ kind: "text", key: `tick${key}|${value}`, class: "tablechart-tick", style: "", row: 0, opacity, frame: true, x, y: place, text });
	}
};

/** The names of the series of each axis, over its numbers, from the outer edge inwards. */
const titlesOf = (frame: Frame, opacity: number, layer: Element): Text[] => {
	if (!frame.second) return [];
	const [leftTitle, rightTitle] = frame.second.titles;
	const y = 2 + textHeight(layer, "tablechart-axis-title") / 2;
	const title = (key: string, text: string, x: number): Text => ({ kind: "text", key, class: "tablechart-axis-title", style: "", row: 0, opacity, frame: true, x, y, text });
	const half = (text: string) => textWidth(text, layer, "tablechart-axis-title") / 2;
	return [title("title|left", leftTitle, half(leftTitle)), title("title|right", rightTitle, frame.width - half(rightTitle))];
};

/** Zero, or the foot of a scale without zero; on an upright chart, of the room under zero if no value is below it. */
export const baseOf = (frame: Frame, across: boolean): number =>
	!across && frame.bottom > frame.start && frame.low >= 0 ? frame.bottom : frame.at(Math.min(Math.max(0, frame.low), frame.high));

/**
 * The baseline at zero, or at the foot of a scale without zero, or of the room under zero if no value is below it; gridlines and
 * the axis if asked. `across` for a bar chart.
 */
export const axesOf = (frame: Frame, ask: Ask, layer: Element, across: boolean): Axes => {
	const { at, left, right, top, bottom, ticks } = frame;
	const opacity = 1;
	const base = baseOf(frame, across);

	// Along the plot at a place on the value axis: across it for columns and lines, down it for bars.
	const along = (key: string, className: string, place: number): Segment =>
		across ? line(key, className, place, top, place, bottom, opacity) : line(key, className, left, place, right, place, opacity);

	const under = ask.grid ? frame.grid.map((value): Segment => ({ ...along(`grid|${value}`, "tablechart-grid", at(value)), span: true, level: value })) : [];
	const over: Mark[] = [along("rule", "tablechart-rule", base)];
	const texts: Text[] = [];
	if (!frame.axis) return { under, over, texts };

	if (!across) {
		const onRight = frame.axis === "right";
		// Keys by side, so an axis that changes sides at a toggle fades out on one side and in on the other.
		uprightAxis(frame, onRight ? "|right" : "", onRight ? right : left, base, onRight ? 1 : -1, opacity, layer, over, texts);
		if (frame.second) uprightAxis(frame.second, "|right", right, base, 1, opacity, layer, over, texts, false);
		return { under, over, texts: [...texts, ...titlesOf(frame, opacity, layer)] };
	}

	over.push(line("axis", "tablechart-axis", at(frame.low), bottom, at(frame.high), bottom, opacity));

	for (const value of ticks) {
		const place = at(value);
		const text = frame.tickText(value);
		over.push({ ...line(`mark|${value}`, "tablechart-axis", place, bottom, place, bottom + MARK, opacity), tick: "", level: value });
		texts.push({ kind: "text", key: `tick|${value}`, class: "tablechart-tick", style: "", row: 0, opacity, frame: true, x: place, y: bottom + TICK_GAP + frame.line * 0.4, text });
	}

	return { under, over, texts };
};

