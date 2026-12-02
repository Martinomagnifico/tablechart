// Edges in a dark (or, on a dark background, light) shade of the hue of their parts, instead of a grey.
import { contrastOf, type Method } from "../js/colour/core/methods";
import { type Colour, over } from "../js/colour/core/rgb";
import { fromOklab, toOklab } from "./oklab";

/** The mean of colours in OKLab, so their mean hue. */
const meanOf = (colours: Colour[]): number[] => {
	const labs = colours.map(toOklab);
	return [0, 1, 2].map((channel) => labs.reduce((sum, lab) => sum + lab[channel], 0) / labs.length);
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
