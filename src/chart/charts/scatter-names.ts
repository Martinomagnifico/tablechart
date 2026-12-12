// The name of each marker of a scatter chart beside it, as published: on the right if there is room, else on the left, above,
// below or at a corner, where it covers no marker and no other name and stays inside the axes. Larger markers get their place first.
import { avoidCollisions, crosses, nameKey, textHeight, textSize, textWidth, wrappedHeight } from "../kit";
import type { Box } from "../layout/collision";
import type { Ask, Data } from "../data";
import type { Segment, Text } from "../scene";
import type { ScatterFrame } from "./scatter-frame";

// Where a name goes, in order: right, left, above, below, then the corners.
const SIDES = ["right", "left", "above", "below", "right", "left", "right", "left"];

// Between a marker and its name, in pixels.
const GAP = 4;

// A name wider than this, in em, wraps onto more lines, as published.
const WRAP = 12;

export interface Marker {
	row: number;
	x: number;
	y: number;
	radius: number;

	/** Its group, which is its series, and when it comes at a build, in steps of the stagger. */
	series: number;
	step: number;
	on: boolean;
	merged?: number[];
}

/** Rows at the same place share one name: of the largest bubble, or else the first, with the number of the others. */
const sharedNames = (data: Data, markers: Marker[]): Map<number, number> => {
	const places = new Map<string, Marker[]>();

	for (const marker of markers.filter((one) => one.on)) {
		const place = `${data.points?.x[marker.row]} ${data.points?.y[marker.row]}`;
		places.get(place)?.push(marker) ?? places.set(place, [marker]);
	}

	// By row: the number of others for the row that shows the name, -1 for a row whose name is not shown.
	const shared = new Map<number, number>();
	const sizeOf = (marker: Marker) => Math.abs(data.points?.size?.[marker.row] ?? 0);

	for (const same of places.values()) {
		if (same.length < 2) continue;
		const shown = same.reduce((best, candidate) => (sizeOf(candidate) > sizeOf(best) || (sizeOf(candidate) === sizeOf(best) && candidate.row < best.row) ? candidate : best));
		for (const marker of same) shared.set(marker.row, marker === shown ? same.length - 1 : -1);
	}

	return shared;
};

/** The places a name can take beside its marker, kept inside `room`, without the space above and below its letters. */
const candidatesOf = ({ x, y, radius }: Marker, [width, height]: Size, room: Box): Box[] => {
	const [left, top, roomWidth, roomHeight] = room;
	const inset = height * 0.1;
	const corner = radius * 0.7 + GAP / 2;
	const box = (boxLeft: number, boxTop: number): Box => [Math.max(left, Math.min(boxLeft, left + roomWidth - width)), Math.max(top, Math.min(boxTop, top + roomHeight - height)) + inset, width, height - 2 * inset];

	return [
		box(x + radius + GAP, y - height / 2),
		box(x - radius - GAP - width, y - height / 2),
		box(x - width / 2, y - radius - GAP - height),
		box(x - width / 2, y + radius + GAP),
		box(x + corner, y - corner - height),
		box(x - corner - width, y - corner - height),
		box(x + corner, y + corner),
		box(x - corner - width, y + corner),
	];
};

/** What the names keep clear of besides the markers, such as the names of a quadrant, and the lines that get a halo where they cross a name. */
type Size = [width: number, height: number];

/** The width and height of each name; one wider than 12em wraps within that. */
const sizesOf = (named: Marker[], textOf: (row: number) => string, layer: Element): Map<number, Size> => {
	const line = textHeight(layer, "tablechart-name");
	const widest = WRAP * textSize(layer, "tablechart-name");

	return new Map(
		named.map((marker): [number, Size] => {
			const text = textOf(marker.row);
			const width = textWidth(text, layer, "tablechart-name");
			return [marker.row, width > widest ? [widest, wrappedHeight(text, layer, "tablechart-name", widest)] : [width, line]];
		}),
	);
};

export interface Around {
	taken: Box[];
	lines: Segment[];
}

/**
 * A name per row, in the order of `markers` (largest first); one without room, or of a marker that is off, cannot be seen. A line
 * through a name, such as of a quadrant, stops around it, by a halo.
 */
export const scatterNames = (data: Data, ask: Ask, frame: ScatterFrame, markers: Marker[], layer: Element, around: Around): Text[] => {
	const shared = sharedNames(data, markers);
	const line = textHeight(layer, "tablechart-name");
	const more = (row: number) => shared.get(row) ?? 0;
	const textOf = (row: number) => `${data.names[row] ?? ""}${more(row) > 0 ? ` +${more(row)}` : ""}`;

	// A little room along the axes, so a name does not touch them.
	const room: Box = [frame.left + 1.5 * GAP, frame.top, frame.right - frame.left - 1.5 * GAP, frame.bottom - frame.top - 1.5 * GAP];
	const named = markers.filter((marker) => marker.on && more(marker.row) >= 0);
	const sizes = sizesOf(named, textOf, layer);
	const candidates = named.map((marker) => candidatesOf(marker, sizes.get(marker.row) ?? [0, line], room));
	const shown = markers.filter((marker) => marker.on).map(({ x, y, radius }): Box => [x - radius, y - radius, 2 * radius, 2 * radius]);
	const chosen = ask.names === false ? named.map(() => null) : avoidCollisions(candidates, [...shown, ...around.taken], room);
	const places = new Map(named.map((marker, index) => [marker.row, { pick: chosen[index], boxes: candidates[index] }]));

	return markers.map((marker): Text => {
		const place = places.get(marker.row);
		const pick = place?.pick ?? null;
		const [left, top, width, boxHeight] = pick === null || !place ? [marker.x, marker.y, 0, 0] : place.boxes[pick];
		const others = more(marker.row);
		const crossed = pick !== null && around.lines.some((one) => crosses([left, top, width, boxHeight], one));
		const wraps = (sizes.get(marker.row)?.[1] ?? 0) > line + 0.5;

		return {
			kind: "text",
			key: `name|${marker.row}`,
			class: "tablechart-name",
			style: wraps ? `--_wrap: ${Math.round(width * 100) / 100}px;` : "",
			row: marker.step,
			source: { row: marker.row },
			data: { ...(pick === null ? {} : { side: SIDES[pick] }), ...(others > 0 ? { more: String(others) } : {}), ...(others < 0 ? { same: "" } : {}) },
			opacity: pick === null || ask.empty ? 0 : 1,
			x: left + width / 2,
			y: top + boxHeight / 2,
			text: data.names[marker.row] ?? "",
			...(crossed ? { halo: 1, haloLate: true } : {}),
			...nameKey(data, marker.row),
		};
	});
};
