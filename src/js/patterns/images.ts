// An own image as a pattern, from `url(...)`. An SVG goes in as vectors, so it stays sharp; another image, such as a PNG, as an image.

export type OwnImage = { viewBox: string; inner: string } | { href: string };

// Read once per address; null while it loads.
const images = new Map<string, OwnImage | null>();

/** The address in `url(...)`, or null for a built-in pattern. */
export const addressOf = (pattern: string): string | null => {
	const match = pattern.match(/^url\(\s*["']?(.*?)["']?\s*\)$/);
	return match ? match[1] : null;
};

// Every fill and stroke colour, except none, becomes currentColor, so the shape gets the colour of the pattern.
const recolour = (markup: string): string =>
	markup
		.replace(/\b(fill|stroke)="(?!none")[^"]*"/g, '$1="currentColor"')
		.replace(/(^|[;{\s"'])(fill|stroke)\s*:\s*(?!none\b)[^;}"']+/g, "$1$2: currentColor");

const keep = (address: string, text: string | null): void => {
	const root = text ? new DOMParser().parseFromString(text, "image/svg+xml").documentElement : null;
	const vector = root?.nodeName === "svg";
	images.set(address, vector ? { viewBox: root.getAttribute("viewBox") ?? "0 0 20 20", inner: recolour(root.innerHTML) } : { href: address });
};

/** True for an SVG, which is drawn as vectors; another image only gives its shape, through a mask. */
export const isVector = (image: OwnImage): boolean => "inner" in image;

/** The image at `address`, or null while it loads; `loaded` runs once it is there. */
export const imageAt = (address: string, loaded: () => void): OwnImage | null => {
	if (images.has(address)) return images.get(address) ?? null;
	images.set(address, null);

	const svg = /\.svg(?:[?#]|$)/i.test(address) || address.startsWith("data:image/svg");

	const read = svg ? fetch(address).then((response) => (response.ok ? response.text() : null)) : Promise.resolve(null);

	read
		.catch(() => null)
		.then((text) => {
			keep(address, text);
			loaded();
		});

	return null;
};

/** The image as SVG, at a place and size, turned around its middle by `angle` degrees. */
export const placeImage = (image: OwnImage, x: number, y: number, size: number, angle: number, paint = ""): string => {
	const turn = angle ? ` transform="rotate(${angle} ${x + size / 2} ${y + size / 2})"` : "";
	const box = ` x="${x}" y="${y}" width="${size}" height="${size}"`;

	if ("inner" in image) return `<g${turn}><svg viewBox="${image.viewBox}"${box}${paint}>${image.inner}</svg></g>`;
	return `<image href="${image.href}"${box}${turn}/>`;
};
