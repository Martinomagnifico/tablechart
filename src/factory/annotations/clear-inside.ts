// A number inside a part that a reference line goes through moves within its part, clear of the line; with no room there, it gets a halo.
import type { Segment, Text } from "../scene";
import type { Area } from "./label-place";

// Between the digits and the line, in pixels.
const CLEAR = 2;

/** Where along one axis a text from `start` to `start + size` is clear of a line at `line`, within `low` to `high`; null without room. */
const clearAlong = (middle: number, size: number, line: number, low: number, high: number): number | null => {
	const before = line - CLEAR - size / 2;
	const after = line + CLEAR + size / 2;
	const options = [before, after].filter((place) => place - size / 2 >= low && place + size / 2 <= high);
	if (!options.length) return null;
	return options.reduce((nearest, place) => (Math.abs(place - middle) < Math.abs(nearest - middle) ? place : nearest));
};

/** Whether a straight line, upright or across, goes through a box. */
export const crosses = ([left, top, width, height]: Area, { x1, y1, x2, y2 }: Segment): boolean =>
	x1 === x2
		? left < x1 && x1 < left + width && top < Math.max(y1, y2) && top + height > Math.min(y1, y2)
		: top < y1 && y1 < top + height && left < Math.max(x1, x2) && left + width > Math.min(x1, x2);

/** The number moved clear of the lines that go through it, inside its part; or with a halo where it cannot be. */
export const clearOfLines = (text: Text, [left, top, width, height]: Area, lines: Segment[]): Text => {
	const [partLeft, partTop, partWidth, partHeight] = text.clip ?? [left, top, width, height];
	let moved = text;

	for (const line of lines) {
		const upright = line.x1 === line.x2;
		if (!crosses([moved.x - width / 2, moved.y - height / 2, width, height], line)) continue;

		const place = upright ? clearAlong(moved.x, width, line.x1, partLeft, partLeft + partWidth) : clearAlong(moved.y, height, line.y1, partTop, partTop + partHeight);
		if (place === null) return { ...text, halo: 1 };
		moved = upright ? { ...moved, x: place } : { ...moved, y: place };
	}

	return moved;
};
