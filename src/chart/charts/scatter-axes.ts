// The axes of a scatter chart as marks: a line up and a line across with a short mark and a number at each of their numbers,
// the headers of the two columns as their titles, and gridlines both ways if asked.
import { line, textHeight, textWidth } from "../kit";
import type { Ask, Data } from "../data";
import type { Mark, Segment, Text } from "../scene";
import { AXIS_GAP, type ScatterFrame } from "./scatter-frame";

// The short mark at each number of an axis, in pixels.
const MARK = 4;

export interface ScatterAxes {
	under: Segment[];
	over: Mark[];
	texts: Text[];
}

const tickText = (key: string, x: number, y: number, text: string): Text => ({ kind: "text", key, class: "tablechart-tick", style: "", row: 0, opacity: 1, frame: true, x, y, text });

/** The title of an axis, with the translation key of its header; the one up is turned, as published. */
const titleOf = (data: Data, axis: "x" | "y", x: number, y: number): Text[] => {
	const points = data.points;
	const [text, key] = points ? [points.titles[axis], points.keys[axis]] : ["", null];
	if (!text) return [];
	const translation: Pick<Text, "translation"> = key && data.keyAttribute ? { translation: [data.keyAttribute, key] } : {};
	return [{ kind: "text", key: `title|${axis}`, class: "tablechart-axis-title", style: "", data: { axis }, row: 0, opacity: 1, frame: true, x, y, text, ...translation }];
};

export const scatterAxes = (frame: ScatterFrame, data: Data, ask: Ask, layer: Element): ScatterAxes => {
	const { left, right, top, bottom, x, y } = frame;
	const tickHeight = textHeight(layer, "tablechart-tick");

	const grid = (key: string, x1: number, y1: number, x2: number, y2: number): Segment => ({ ...line(key, "tablechart-grid", x1, y1, x2, y2, 1), span: true });
	const under = ask.grid ? [...x.ticks.map((value) => grid(`grid|x|${value}`, x.at(value), top, x.at(value), bottom)), ...y.ticks.map((value) => grid(`grid|y|${value}`, left, y.at(value), right, y.at(value)))] : [];

	const over: Mark[] = [line("axis|y", "tablechart-axis", left, top, left, bottom, 1), line("axis|x", "tablechart-axis", left, bottom, right, bottom, 1)];
	const texts: Text[] = [];

	for (const value of x.ticks) {
		over.push(line(`mark|x|${value}`, "tablechart-axis", x.at(value), bottom, x.at(value), bottom + MARK, 1));
		texts.push(tickText(`tick|x|${value}`, x.at(value), bottom + AXIS_GAP + tickHeight / 2, x.text(value)));
	}

	for (const value of y.ticks) {
		const text = y.text(value);
		over.push(line(`mark|y|${value}`, "tablechart-axis", left, y.at(value), left - MARK, y.at(value), 1));
		texts.push(tickText(`tick|y|${value}`, left - AXIS_GAP - textWidth(text, layer, "tablechart-tick") / 2, y.at(value), text));
	}

	const title = textHeight(layer, "tablechart-axis-title");
	texts.push(...titleOf(data, "x", (left + right) / 2, frame.height - title / 2), ...titleOf(data, "y", title / 2, (top + bottom) / 2));
	return { under, over, texts };
};
