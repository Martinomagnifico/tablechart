// Where the labels of the lines across a chart go, decided before its layout, as the plot may need room for them on the right.
import type { Ask, Data } from "../data";
import { written } from "../format";
import { labelText } from "./label";
import { labelSize } from "../measure";
import { formatFor, referenceValue, seriesOf } from "./reference-value";
import type { ReferenceSpec } from "./specs";
import { bendRoom } from "./bends";

/** On their lines (one label), beside the plot (two or more), or in the key under the chart (too wide for beside it). */
export type LabelSide = "on" | "beside" | "key";

// The space between the plot and the labels beside it, in pixels; the lines bend half way.
export const BESIDE_GAP = 12;

// A label wider than this share of the chart goes in the key, and so does a side that would take more than this share.
const WIDEST = 0.2;
const MOST = 0.25;

/** The labels of lines across the chart, their side, and the room that side takes on the right of the plot. */
export const referenceSide = (specs: ReferenceSpec[], data: Data, ask: Ask, layer: Element, across: boolean): { side: LabelSide; room: number } => {
	if (across && !data.points) return { side: "on", room: 0 };

	const texts = specs.flatMap((spec) => {
		if (data.points && !spec.yAxis) return [];
		const value = spec.byName || !spec.text ? null : referenceValue(spec, data, ask);
		const format = formatFor(spec, data, seriesOf(spec, data, ask));
		return value === null ? [] : [labelText(spec.text, written(value, format), false)];
	});

	if (texts.length < 2) return { side: "on", room: 0 };
	const widest = Math.max(...texts.map((text) => labelSize(text, layer)[0]));
	const room = widest + bendRoom(texts.length, BESIDE_GAP);
	if (widest > ask.width * WIDEST || room > ask.width * MOST) return { side: "key", room: 0 };
	return { side: "beside", room };
};
