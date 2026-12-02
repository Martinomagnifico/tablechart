// A number of a line over columns: the colour of the numbers inside the column it is in, or a halo where it reaches one.
import type { OverInk, Text } from "../scene";

type Rect = { x: number; y: number; width: number; height: number; series: number; row: number };

/** The column a box at `x` and `y` is fully inside, if any, and whether it reaches a column at all. */
const columnAt = (x: number, y: number, [width, height]: [number, number], columns: Rect[]): { holder?: Rect; reaches: boolean } => {
	const [left, top, right, bottom] = [x - width / 2, y - height / 2, x + width / 2, y + height / 2];
	const holder = columns.find((box) => left >= box.x && right <= box.x + box.width && top >= box.y && bottom <= box.y + box.height);
	const reaches = columns.some((box) => left < box.x + box.width && right > box.x && top < box.y + box.height && bottom > box.y);
	return { holder, reaches };
};

/**
 * A number of a line over a column, as in the published library: one inside a column, off the line, gets the colour of a number
 * inside that column (with `textcolor`); one that reaches a column, or without that colour, gets a halo in the background colour.
 */
export const overColumns = (texts: Text[], columns: Rect[], inks: OverInk[][] | undefined, halos: boolean, size: (text: Text) => [number, number]): Text[] =>
	texts.map((text) => {
		if (!text.opacity) return text;
		const { holder, reaches } = columnAt(text.x, text.y, size(text), columns);
		const overInk = holder && inks?.[holder.series]?.[holder.row];
		if (overInk) return { ...text, over: 1, overInk, data: { place: "over" } };
		return reaches && halos ? { ...text, halo: 1 } : text;
	});

/**
 * The places of a number of a line over columns. Over a column at least as wide as it, it is clearest straight above or below its
 * point, so those come first. It takes the other side of its point only inside one column or clear of all of them, not across
 * their edges; on its first side it may move as the first place may: across an edge, with a halo.
 */
export const placesOverColumns = (texts: Text[], columns: Rect[], size: (text: Text) => [number, number]): Text[] =>
	texts.map((text) => {
		if (!text.places || !text.anchor) return text;
		const [width] = size(text);
		const [x, point] = text.anchor;
		const upright = columns.some((box) => x >= box.x && x <= box.x + box.width && width <= box.width);
		const ordered = upright ? [...text.places.filter((place) => place.straight), ...text.places.filter((place) => !place.straight)] : text.places;
		const firstAbove = ordered[0].y < point;

		const places = ordered.filter((place, index) => {
			if (!index || place.y < point === firstAbove) return true;
			const { holder, reaches } = columnAt(place.x, place.y, size(text), columns);
			return !!holder || !reaches;
		});

		return { ...text, places };
	});
