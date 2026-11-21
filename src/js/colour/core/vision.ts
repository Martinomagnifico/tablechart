// How far apart two colours look, also to someone with a colour vision deficiency.
import type { Colour } from "./rgb";

/** The colour vision deficiencies, as the colour matrices of Machado, Oliveira and Fernandes (2009) at full strength, in linear RGB. */
export const VISIONS: Record<string, number[] | null> = {
	"": null,
	deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
	protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
	tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

const linear = (value: number): number => {
	const fraction = value / 255;
	return fraction <= 0.04045 ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4;
};

// The colour as seen with a deficiency, in linear RGB.
const seen = (colour: Colour, matrix: number[] | null): number[] => {
	const channels = colour.slice(0, 3).map(linear);
	if (!matrix) return channels;

	return [0, 1, 2].map((row) =>
		Math.min(1, Math.max(0, matrix[row * 3] * channels[0] + matrix[row * 3 + 1] * channels[1] + matrix[row * 3 + 2] * channels[2]))
	);
};

// OKLab, where an equal distance looks about equally different.
const oklab = ([red, green, blue]: number[]): number[] => {
	const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
	const middle = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
	const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);

	return [
		0.2104542553 * long + 0.793617785 * middle - 0.0040720468 * short,
		1.9779984951 * long - 2.428592205 * middle + 0.4505937099 * short,
		0.0259040371 * long + 0.7827717662 * middle - 0.808675766 * short,
	];
};

/** How far apart two colours look, as seen with `vision`: about 0.02 is just visible, below 0.07 they look nearly the same. */
export const distanceOf = (first: Colour, second: Colour, vision: string): number => {
	const matrix = VISIONS[vision] ?? null;
	const [one, two] = [first, second].map((colour) => oklab(seen(colour, matrix)));
	return Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]);
};
