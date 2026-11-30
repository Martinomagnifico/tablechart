// The frame of a chart as marks: the baseline, the gridlines, the axis with its numbers. A new scale moves them with the rest.
import type { Ask } from "../data";
import { type Frame, TICK_GAP, textWidth } from "../frame";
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

const line = (key: string, className: string, x1: number, y1: number, x2: number, y2: number, opacity: number): Segment => ({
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

/** The baseline at zero, or at the foot of a scale without zero; gridlines and the axis if asked. `across` for a bar chart. */
export const axesOf = (frame: Frame, ask: Ask, layer: Element, across: boolean): Axes => {
	const { at, left, right, top, bottom, ticks } = frame;
	const opacity = ask.empty ? 0 : 1;
	const base = at(Math.min(Math.max(0, frame.low), frame.high));

	// Along the plot at a place on the value axis: across it for columns and lines, down it for bars.
	const along = (key: string, className: string, place: number): Segment =>
		across ? line(key, className, place, top, place, bottom, opacity) : line(key, className, left, place, right, place, opacity);

	const under = ask.grid ? ticks.map((value) => along(`grid|${value}`, "tf-grid", at(value))) : [];
	const over: Mark[] = [along("rule", "tf-rule", base)];
	const texts: Text[] = [];
	if (!ask.axis) return { under, over, texts };

	const onRight = !across && ask.axis === "right";
	const edge = across ? bottom : onRight ? right : left;
	const outward = onRight || across ? 1 : -1;
	const [first, last] = [at(frame.low), at(frame.high)];
	over.push(across ? line("axis", "tf-axis", first, edge, last, edge, opacity) : line("axis", "tf-axis", edge, first, edge, last, opacity));

	for (const value of ticks) {
		const place = at(value);
		const text = frame.tickText(value);
		over.push(across ? line(`mark|${value}`, "tf-axis", place, edge, place, edge + MARK, opacity) : line(`mark|${value}`, "tf-axis", edge, place, edge + MARK * outward, place, opacity));

		const [x, y] = across ? [place, edge + TICK_GAP + frame.line * 0.4] : [edge + (TICK_GAP + textWidth(text, layer, "tf-tick") / 2) * outward, place];
		texts.push({ kind: "text", key: `tick|${value}`, class: "tf-tick", style: "", row: 0, opacity, frame: true, x, y, text });
	}

	return { under, over, texts };
};
