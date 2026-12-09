// Long names under columns wrap within their column, as in the published library: all a little smaller if a word is wider than its
// column, down to `least`, and then hyphenated where the browser knows the language. Else they get smaller or fewer on one line.
import { textSize, textWidth, wrapFits, wrappedHeight } from "../measure";

// The room a name leaves on each side in its column, as a share of its size; and how small names get, as in the published library.
export const NAME_PADDING = 0.2;
export const NAMES_LEAST = 0.7;

export interface Wrap {
	/** How wide a name may be: its column, without the padding. */
	room: number;

	/** The size of the names, as a share of their own size, and the height of the tallest one. */
	scale: number;
	tallest: number;
}

const widestWord = (text: string, layer: Element): number => text.split(/\s+/).reduce((most, word) => Math.max(most, textWidth(word, layer, "tablechart-name")), 0);

/** The wrap of names in columns `band` wide; null if they all fit on one line, or a word does not fit even at `least` and hyphenated. */
export const wrapOf = (names: string[], band: number, layer: Element, least: number): Wrap | null => {
	const room = band - textSize(layer, "tablechart-name") * NAME_PADDING;
	const wide = names.filter((name) => textWidth(name, layer, "tablechart-name") > room);
	if (!wide.length || room <= 0) return null;

	const smallest = Math.min(1, ...wide.map((name) => room / widestWord(name, layer)));
	if (smallest < least && !wide.every((name) => wrapFits(name, layer, "tablechart-name", room / least))) return null;
	const scale = Math.max(smallest, least);

	// Measured at full size in the room that the smaller size has, so a name breaks at the same words.
	const tallest = wide.reduce((most, name) => Math.max(most, wrappedHeight(name, layer, "tablechart-name", room / scale)), 0) * scale;
	return { room, scale, tallest };
};
