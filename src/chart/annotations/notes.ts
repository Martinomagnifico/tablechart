// Notes as a change of a scene after its layout: an upright line at the row of each note, from the top down to zero, with the note
// in the room above the plot, over its row or beside it, where it covers nothing; else one row lower. A number under it is left out.
import { type Ask, rowWaits } from "../data";
import type { Mark, Scene, Segment, Text } from "../scene";
import { coveredLine, coverMasks } from "./covers";
import { labelSize } from "../measure";
import { type Area, bestPlace, crowdOf, textArea, touches } from "./label-place";
import { clearValues, segmentOf, textIn, underPoints, valueAreas } from "./marks";
import type { NoteSpec } from "./note-specs";

export interface NoteAsk {
	specs: NoteSpec[];
	ask: Ask;

	/** How many series the chart has, to tell whether a row waits for a step. */
	count: number;
	layer: Element;

	/** Per note, per series, whether its line over its columns is in the background colour. */
	covered: readonly (readonly boolean[])[];
}

// Between a note and its line, and between its two rows of places, in pixels.
const GAP = 4;

/** The room above the plot for notes: one row of them, and a gap. */
export const noteRoomOf = (layer: Element): number => labelSize("Note", layer, "note")[1] + GAP;

let warned = false;

const isLabel = (mark: Mark): mark is Text => mark.kind === "text" && mark.class.includes("tablechart-badge") && mark.opacity > 0;

/** Where a note can go, in order: over its line, to its right, to its left; at the top, then one row lower. */
const placesOf = (x: number, top: number, [width, height]: [number, number]): Area[] =>
	[top, top + height + GAP / 2].flatMap((y): Area[] => [
		[x - width / 2, y, width, height],
		[x + GAP, y, width, height],
		[x - GAP - width, y, width, height],
	]);

const ownOf = (key: string, kind: string, spec: NoteSpec, opacity: number) => ({ key, class: `${kind} ${spec.classes}`.trim(), row: spec.row, opacity, data: { kind: "note" } });

/** The scene with its notes: their lines under the points, their labels over the numbers. */
export const withNotes = (scene: Scene, { specs, ask, count, layer, covered }: NoteAsk): Scene => {
	if (!specs.length || !scene.value || !scene.plot) return scene;

	if (scene.value.across) {
		if (!warned) console.warn("[tablechart] A note works on a chart with its rows across, such as a line or column chart.");
		warned = true;
		return scene;
	}

	const plot = scene.plot;
	const zero = scene.value.atOf(0)(0);
	const foot = Math.min(Math.max(Number.isFinite(zero) ? zero : plot.bottom, plot.top), plot.bottom);

	const values = valueAreas(scene, layer);
	const crowd = crowdOf(scene, values);
	crowd.labels.push(...scene.marks.filter(isLabel).map((text) => textArea(text, labelSize(text.text, layer))));
	const hidden = new Set<string>();
	const lines: Segment[] = [];
	const labels: Text[] = [];
	const masks: Mark[] = [];

	for (const [index, spec] of specs.entries()) {
		const name = scene.marks.find((mark) => mark.key === `name|${spec.row}`);
		if (name?.kind !== "text") continue;

		const x = name.x;
		const opacity = ask.empty || rowWaits(ask, count, spec.row) ? 0 : 1;
		const size = labelSize(spec.text, layer, "note");
		const places = placesOf(x, 0, size);
		const area = bestPlace(places, crowd) ?? places[0];
		crowd.labels.push(area);

		if (opacity) for (const [key, box] of values) if (touches(area, box)) hidden.add(key);

		// Under a note over the line, the line stops at the note; beside it, it goes up to the top.
		const over = area[0] < x && x < area[0] + area[2];
		const line = segmentOf(ownOf(`note|${index}`, "tablechart-reference", spec, opacity), [x, over ? area[1] + area[3] : 0, x, foot]);
		const covers = coverMasks(scene.marks, covered[index] ?? [], `note${index}`);
		masks.push(...covers);
		lines.push(...(covers.length ? coveredLine(line, `note${index}`) : [line]));
		labels.push(textIn(ownOf(`note-label|${index}`, "tablechart-badge", spec, opacity), spec.text, area, !!ask.empty));
	}

	return { ...scene, marks: [...underPoints(clearValues(scene.marks, values, hidden, lines), lines), ...masks, ...labels] };
};
