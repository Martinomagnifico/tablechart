// Edges and dividers in a dark (or, on a dark background, light) shade of the hue of their parts, instead of a grey.
import { contrastOf, type Method } from "../js/colour/core/methods";
import { type Colour, over } from "../js/colour/core/rgb";
import { fromOklab, toOklab } from "./oklab";

const STEPS = 40;

/** The mean of colours in OKLab, so their mean hue. */
const meanOf = (colours: Colour[]): number[] => {
	const labs = colours.map(toOklab);
	return [0, 1, 2].map((channel) => labs.reduce((sum, lab) => sum + lab[channel], 0) / labs.length);
};

/** The mean hue of `colours`, from their own lightness towards that of `text`: the first step where `enough`, else the text colour. */
export const shadeOf = (colours: Colour[], text: Colour, enough: (colour: Colour) => boolean): Colour => {
	const [lightness, a, b] = meanOf(colours);
	const goal = toOklab(text)[0];

	for (let step = 1; step <= STEPS; step++) {
		const colour = fromOklab([lightness + ((goal - lightness) * step) / STEPS, a, b]);
		if (enough(colour)) return colour;
	}

	return text.slice(0, 3);
};

/**
 * The edge inside parts with these fills: their hue at the lightness of the text, as transparent as it can be while it has
 * enough contrast with the background over each of them. As red, green, blue and alpha.
 */
export const edgeShade = (fills: Colour[], text: Colour, surface: Colour, method: Method): Colour => {
	const [, a, b] = meanOf(fills);
	const base = fromOklab([toOklab(text)[0], a, b]);

	for (let step = 1; step <= 20; step++) {
		const alpha = step / 20;
		if (fills.every((fill) => contrastOf(method, over([...base, alpha], fill), surface) >= method.part)) return [...base, alpha];
	}

	return [...base, 1];
};

/** How far apart two hues are, in degrees, from 0 to 180. */
const hueDistance = (first: Colour, second: Colour): number => {
	const [, a1, b1] = toOklab(first);
	const [, a2, b2] = toOklab(second);
	const turn = Math.abs(Math.atan2(b1, a1) - Math.atan2(b2, a2)) * (180 / Math.PI);
	return turn > 180 ? 360 - turn : turn;
};

// Hues further apart than this, such as yellow and blue, have a mean that is nearly grey.
const FAR = 90;

/**
 * The line in a gap between two parts: the background if that has enough contrast with both, else their mean hue, made darker as
 * needed; for hues far apart, the hue of the darker part.
 */
export const dividerShade = (first: Colour, second: Colour, surface: Colour, text: Colour, method: Method): Colour => {
	const enough = (colour: Colour) => Math.min(contrastOf(method, colour, first), contrastOf(method, colour, second)) >= method.part;
	if (enough(surface)) return surface;
	const grey = hueDistance(first, second) > FAR;
	const darker = toOklab(first)[0] <= toOklab(second)[0] ? first : second;
	return shadeOf(grey ? [darker] : [first, second], text, enough);
};
