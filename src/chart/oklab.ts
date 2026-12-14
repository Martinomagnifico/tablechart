// OKLab, to change the lightness of a colour and keep its hue: from and to sRGB with channels from 0 to 255.

const linear = (value: number): number => {
	const share = value / 255;
	return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};

const gamma = (value: number): number => {
	const share = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
	return Math.round(Math.min(Math.max(share, 0), 1) * 255);
};

export const toOklab = ([red, green, blue]: number[]): number[] => {
	const [r, g, b] = [red, green, blue].map(linear);
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};

const linearOf = ([lightness, chromaA, chromaB]: number[]): number[] => {
	const long = (lightness + 0.3963377774 * chromaA + 0.2158037573 * chromaB) ** 3;
	const medium = (lightness - 0.1055613458 * chromaA - 0.0638541728 * chromaB) ** 3;
	const short = (lightness - 0.0894841775 * chromaA - 1.291485548 * chromaB) ** 3;
	return [
		4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
		-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
		-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
	];
};

const inGamut = (channels: number[]): boolean => channels.every((channel) => channel >= -1e-6 && channel <= 1 + 1e-6);

/** Back to sRGB; a colour outside it pulls its chroma in toward grey to keep its hue and lightness. */
export const fromOklab = ([lightness, chromaA, chromaB]: number[]): number[] => {
	if (lightness <= 0) return [0, 0, 0];
	if (lightness >= 1) return [255, 255, 255];

	const full = linearOf([lightness, chromaA, chromaB]);
	if (inGamut(full)) return full.map(gamma);

	let low = 0;
	let high = 1;
	for (let step = 0; step < 10; step++) {
		const mid = (low + high) / 2;
		if (inGamut(linearOf([lightness, chromaA * mid, chromaB * mid]))) low = mid;
		else high = mid;
	}

	return linearOf([lightness, chromaA * low, chromaB * low]).map(gamma);
};
