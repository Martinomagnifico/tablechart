// Borders and patterns in a darker or lighter shade of the hue of their parts, instead of a grey.
import { contrastOf, type Method } from "./colour/core/methods";
import { BLACK, WHITE } from "./colour/core/pick";
import { type Colour, over } from "./colour/core/rgb";
import { fromOklab, toOklab } from "./oklab";

/** The mean of colours in OKLab, so their mean hue. */
const meanOf = (colours: Colour[]): number[] => {
	const labs = colours.map(toOklab);
	return [0, 1, 2].map((channel) => labs.reduce((sum, lab) => sum + lab[channel], 0) / labs.length);
};

/**
 * The border inside parts with these fills: their hue at the lightness of the text, as transparent as it can be while it has
 * enough contrast with the background over each of them. As red, green, blue and alpha.
 */
export const borderShade = (fills: Colour[], text: Colour, surface: Colour, method: Method): Colour => {
	const [, chromaA, chromaB] = meanOf(fills);
	const base = fromOklab([toOklab(text)[0], chromaA, chromaB]);

	for (let step = 1; step <= 20; step++) {
		const alpha = step / 20;
		if (fills.every((fill) => contrastOf(method, over([...base, alpha], fill), surface) >= method.part)) return [...base, alpha];
	}

	return [...base, 1];
};

/**
 * The ink of a pattern over `fill`: its own hue, shifted lighter or darker by `opacity` toward whichever of white or black has
 * more contrast with `fill` under `method`.
 */
export const patternShade = (fill: Colour, opacity: number, method: Method): Colour => {
	const strength = Math.min(Math.max(opacity, 0), 1);
	const light = contrastOf(method, WHITE, fill) >= contrastOf(method, BLACK, fill);
	const [lightness] = toOklab(over([...(light ? WHITE : BLACK), strength], fill));
	const [fillLightness, chromaA, chromaB] = toOklab(fill);
	// Toward white, taper chroma in step with lightness so light patterns stay soft instead of over-saturating.
	const chroma = light && fillLightness < 1 ? (1 - lightness) / (1 - fillLightness) : 1;
	return fromOklab([lightness, chromaA * chroma, chromaB * chroma]);
};
