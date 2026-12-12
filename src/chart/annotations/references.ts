// Reference lines as a change of a scene after its layout: the line, its cover over columns, and its label, all marks that move with the rest.
import type { Ask, Data } from "../data";
import { written } from "../format";
import type { Elbow, Scene, Segment, Text } from "../scene";
import { coveredLine, coverMasks } from "./covers";
import { keyMarks, type KeyEntry } from "./key";
import { labelParts, labelText } from "./label";
import { labelSize } from "../measure";
import { acrossPlaces, type Area, bestPlace, crowdOf, touches } from "./label-place";
import { clearValues, segmentOf, textIn, underPoints, valueAreas } from "./marks";
import { referencePlace, type ReferencePlace } from "./reference-place";
import { formatFor } from "./reference-value";
import { shiftScene } from "./shift";
import { BESIDE_GAP, type LabelSide } from "./side";
import type { ReferenceSpec } from "./specs";
import { spreadOut } from "./spread";
import { bendOrder, bendRoom } from "./bends";

export interface ReferenceAsk {
	specs: ReferenceSpec[];
	data: Data;
	ask: Ask;
	layer: Element;

	/** Per line, per series, whether the line over its columns is in the background colour. */
	covered: readonly (readonly boolean[])[];

	/** Where the labels of the lines across the chart go, with the room kept for them beside the plot. */
	side: LabelSide;
}

// Two lines closer than this, in pixels, are at the same place.
const SAME = 0.5;

// Under the row of labels above the plot, the room for the lines to bend to their labels; between labels in that row and beside the plot.
const ROW_ROOM = 10;
const ROW_GAP = 6;
const BESIDE_SPACE = 4;

// A line leaves its label this far in from the ends of the label, clear of its round corners.
const INSET = 8;

/** For each line, the earlier line at the same place that it joins, if any. */
const joinsOf = (places: (ReferencePlace | null)[]): (number | null)[] =>
	places.map((place, index) => {
		if (!place) return null;
		const earlier = places.slice(0, index).findIndex((other) => !!other && other.upright === place.upright && Math.abs(other.at - place.at) < SAME);
		return earlier < 0 ? null : earlier;
	});

/** Where on its label a line leaves it: the point nearest the line, so it is straight while the line is under the label. */
const leaveAt = (line: number, middle: number, size: number): number => {
	const room = Math.max(size / 2 - INSET, 0);
	return Math.min(Math.max(line, middle - room), middle + room);
};

const lineOf = (index: number, spec: ReferenceSpec, opacity: number, ends: number[], elbow: Elbow): Segment => ({
	...segmentOf({ key: `reference|${index}`, class: `tablechart-reference ${spec.classes}`.trim(), opacity, data: { line: spec.look } }, ends),
	elbow,
});

/** What a label shows: its text, and the text in its square brackets, open unless it meets another line. */
interface Shown {
	text: string;
	bracket?: [string, string, string, number];
	met: boolean;
}

const labelOf = (index: number, spec: ReferenceSpec, shown: Shown, area: Area, opacity: number, late: boolean): Text => ({
	...textIn({ key: `reference-label|${index}`, class: `tablechart-badge ${spec.classes}`.trim(), opacity, data: { kind: "reference" } }, shown.text, area, late),
	slides: true,
	...(shown.bracket ? { bracket: shown.bracket, open: shown.met ? 0 : 1 } : {}),
});

/** The parts of a label with square brackets, and how wide the text in them is. */
const bracketOf = (text: string, value: string, layer: Element): Shown["bracket"] => {
	const parts = labelParts(text, value);
	if (!parts) return undefined;
	const width = labelSize(labelText(text, value, false), layer)[0] - labelSize(labelText(text, value, true), layer)[0];
	return [...parts, Math.max(width, 0)];
};

/** The scene with its reference lines: under the points and over the columns and lines, with their labels over the numbers. */
export const withReferences = (scene: Scene, { specs, data, ask, layer, covered, side }: ReferenceAsk): Scene => {
	if (!specs.length || !scene.value) return scene;

	const places = specs.map((spec) => referencePlace(spec, scene, data, ask));
	const joins = joinsOf(places);
	const met = places.map((_place, index) => joins[index] !== null || joins.includes(index));

	const valueTexts = places.map((place, index) => (place ? written(place.value, formatFor(specs[index], data, place.series)) : ""));
	const texts = places.map((place, index) => (place && specs[index].text ? labelText(specs[index].text, valueTexts[index], met[index]) : ""));
	const shownOf = (index: number): Shown => ({ text: texts[index], met: met[index], bracket: bracketOf(specs[index].text, valueTexts[index], layer) });

	const sizes = texts.map((text) => (text ? labelSize(text, layer) : ([0, 0] as [number, number])));
	const labelled = (index: number) => !!texts[index] && joins[index] === null;
	const upright = places.flatMap((place, index) => (place?.upright && labelled(index) ? [index] : []));
	const acrossOnes = places.flatMap((place, index) => (place && !place.upright && labelled(index) ? [index] : []));

	// The labels of upright lines in a row above the plot, if together they fit in the width; else in the key. Both count the lines
	// that join another too, with the text in their brackets, so neither changes as lines meet and part.
	const openText = (index: number) => labelText(specs[index].text, valueTexts[index], false);
	const withText = places.flatMap((place, index) => (place?.upright && texts[index] ? [index] : []));
	const openSizes = new Map(withText.map((index) => [index, labelSize(openText(index), layer)]));
	const together = withText.reduce((sum, index) => sum + (openSizes.get(index) as [number, number])[0], 0) + ROW_GAP * Math.max(withText.length - 1, 0);
	const rowFits = together <= scene.width;
	const rowHeight = rowFits && upright.length ? Math.max(...withText.map((index) => (openSizes.get(index) as [number, number])[1])) : 0;
	const rowRoom = bendRoom(withText.length, ROW_ROOM);
	const shift = rowHeight ? rowHeight + rowRoom : 0;
	const shifted = shift ? shiftScene(scene, shift) : scene;
	// Horizontal lines move down with the scene when upright labels add a row above the plot.
	const placed = shift ? places.map((place) => (place && !place.upright ? { ...place, at: place.at + shift } : place)) : places;
	const plot = shifted.plot ?? { left: 0, top: 0, right: shifted.width, bottom: shifted.height };
	const opacity = ask.empty ? 0 : 1;
	const keyed: KeyEntry[] = [];

	const values = valueAreas(shifted, layer);
	const crowd = crowdOf(shifted, values);
	const hidden = new Set<string>();
	const labels: Text[] = [];
	const areas = new Map<number, Area>();

	// Upright lines: their labels spread in the row, each line bending to its own.
	const rowMiddles = spreadOut(upright.map((index) => ({ at: placed[index]?.at ?? 0, size: sizes[index][0] })), ROW_GAP, 0, shifted.width);
	for (const [order, index] of upright.entries()) {
		if (!rowFits) continue;
		const [width, height] = sizes[index];
		areas.set(index, [rowMiddles[order] - width / 2, 0, width, height]);
	}

	// Lines across: beside the plot, spread over its height; or one on its line, where it covers least.
	const besideLabels = placed.filter((place, index) => place && !place.upright && texts[index]).length;
	const sideMiddles = spreadOut(acrossOnes.map((index) => ({ at: placed[index]?.at ?? 0, size: sizes[index][1] })), BESIDE_SPACE, plot.top, plot.bottom);
	for (const [order, index] of acrossOnes.entries()) {
		const place = placed[index] as ReferencePlace;
		const [width, height] = sizes[index];
		if (side === "beside") areas.set(index, [plot.right + bendRoom(besideLabels, BESIDE_GAP), sideMiddles[order] - height / 2, width, height]);
		if (side !== "on") continue;

		const best = bestPlace(acrossPlaces(place.at, plot.left, plot.right, sizes[index]), crowd);
		if (!best) continue;
		areas.set(index, best);
		crowd.labels.push(best);
		for (const [key, box] of values) if (touches(best, box)) hidden.add(key);
	}

	const lines: Segment[] = [];
	const lineIndex: number[] = [];

	// Each line that bends to its label away from it has a bend of its own.
	const besideRoom = bendRoom(besideLabels, BESIDE_GAP);
	const besideTurns = bendOrder(acrossOnes.flatMap((index) => (areas.has(index) && side === "beside" ? [{ index, line: placed[index]?.at ?? 0, label: (areas.get(index) as Area)[1] + (areas.get(index) as Area)[3] / 2 }] : [])));
	const rowTurns = bendOrder(upright.flatMap((index) => {
		const area = areas.get(index);
		return area ? [{ index, line: placed[index]?.at ?? 0, label: leaveAt(placed[index]?.at ?? 0, area[0] + area[2] / 2, area[2]) }] : [];
	}));

	for (const [index, place] of placed.entries()) {
		if (!place) continue;
		const joined = joins[index];
		const shown = joined === null ? opacity : 0;
		const area = areas.get(joined ?? index);
		if (texts[index] && !area) keyed.push({ index, text: texts[index], look: specs[index].look, classes: specs[index].classes, room: openText(index), hidden: joined !== null });

		let line: Segment;

		if (place.upright) {
			const top = area && joined === null ? area[1] + area[3] : plot.top;
			const slot = rowTurns.get(index);
			const bend = area && joined === null ? top + (slot ? (rowRoom * (slot.slot + 1)) / (slot.count + 1) : rowRoom / 2) : top;
			const x = area && joined === null ? leaveAt(place.at, area[0] + area[2] / 2, area[2]) : place.at;
			line = lineOf(index, specs[index], shown, [place.at, bend, place.at, plot.bottom], { x, y: top, bend, upright: true });
		} else {
			const beside = side === "beside" && area && joined === null;
			// On its line at an end, the line stops at the label.
			const onLine = side === "on" && area && joined === null && Math.abs(area[1] + area[3] / 2 - place.at) < 1;
			const [left, right] = onLine ? (area[0] > plot.left ? [plot.left, area[0]] : [area[0] + area[2], plot.right]) : [plot.left, plot.right];
			const slot = besideTurns.get(index);
			const bend = plot.right + (slot ? (besideRoom * (slot.count - slot.slot)) / (slot.count + 1) : besideRoom / 2);
			const elbow = beside ? { x: area[0], y: area[1] + area[3] / 2, bend, upright: false } : { x: right, y: place.at, bend: right, upright: false };
			line = lineOf(index, specs[index], shown, [left, place.at, right, place.at], elbow);
		}

		lines.push(line);
		lineIndex.push(index);
		if (area && texts[index]) labels.push(labelOf(index, specs[index], shownOf(index), area, shown, !!ask.empty));
	}

	const marks = clearValues(shifted.marks, values, hidden, lines);
	const masks = lines.flatMap((_line, index) => coverMasks(shifted.marks, covered[lineIndex[index]] ?? [], lineIndex[index]));
	const drawn = lines.flatMap((line, index) => (masks.some((mask) => mask.into === `cover|${lineIndex[index]}`) ? coveredLine(line, lineIndex[index]) : [line]));
	const key = keyMarks(keyed, shifted.height, shifted.width, layer, opacity);

	// A later label under an earlier one, so the label of a line that joins another waits under that one's label.
	return { ...shifted, height: shifted.height + key.height, marks: [...underPoints(marks, drawn), ...masks, ...labels.reverse(), ...key.marks] };
};
