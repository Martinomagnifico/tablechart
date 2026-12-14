// One tile of a pattern as SVG, and one shape of it for a square in the legend.
import { addressOf, imageAt, isVector, type OwnImage, placeImage } from "./images";

export interface TileStyle {
	/** The colour of the lines or shapes, in the hue of the fill. */
	ink: string;
	opacity: number;

	/** The space between lines or shapes, the width of a line and the radius of a dot, in pixels. */
	distance: number;
	width: number;
	dot: number;
}

// An own image, turned a little, so a shape such as a leaf does not stand straight.
const OWN_ANGLE = -10;

const short = (value: number): number => Math.round(value * 100) / 100;

const linesOf = (style: TileStyle) =>
	`stroke="${style.ink}" stroke-width="${short(style.width)}" fill="none"${style.opacity < 1 ? ` stroke-opacity="${style.opacity}"` : ""}`;

const filledOf = (style: TileStyle) => `fill="${style.ink}"${style.opacity < 1 ? ` fill-opacity="${style.opacity}"` : ""}`;

// Two shapes per tile, in shifted rows, each inside the tile: a shape cut at the edge of a tile shows as a thin seam.
const twoShapes = (draw: (x: number, y: number) => string, size: number): string =>
	draw(short(size / 4), short(size / 4)) + draw(short((size * 3) / 4), short((size * 3) / 4));

const triangle = (x: number, y: number, side: number) =>
	`M${x},${short(y - side * 0.58)} L${short(x + side / 2)},${short(y + side * 0.29)} L${short(x - side / 2)},${short(y + side * 0.29)}Z`;

// An SVG as vectors in the colour of the pattern; Safari blurs a mask inside a pattern. Another image only gives its shape.
const ownImage = (image: OwnImage, style: TileStyle, id: string, size: number, draw: (paint: string) => string): string => {
	const opacity = style.opacity < 1 ? ` fill-opacity="${style.opacity}" stroke-opacity="${style.opacity}"` : "";
	if (isVector(image)) return draw(` color="${style.ink}" fill="currentColor"${opacity}`);
	return `<mask id="${id}-mask" style="mask-type: alpha">${draw("")}</mask><rect width="${size}" height="${size}" ${filledOf(style)} mask="url(#${id}-mask)"/>`;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * The tile of a pattern: its size and its SVG, with the fill under the pattern. Diagonal lines and shifted rows need a tile of
 * the distance times the root of 2. Null for an own image that is still loading, or a pattern that does not exist.
 */
export const tileOf = (pattern: string, fill: string, style: TileStyle, id: string, loaded: () => void): { size: number; markup: string } | null => {
	const lines = linesOf(style);
	const filled = filledOf(style);
	const diagonal = style.distance * Math.SQRT2;
	let size = short(diagonal);
	let body: string;

	if (pattern === "stripes" || pattern === "backstripes" || pattern === "cross") {
		// The lines run on past the corners, so they meet the lines of the next tile.
		const up = `<path d="M-1,1 l2,-2 M0,${size} L${size},0 M${short(size - 1)},${short(size + 1)} l2,-2" ${lines}/>`;
		const down = `<path d="M-1,${short(size - 1)} l2,2 M0,0 L${size},${size} M${short(size - 1)},-1 l2,2" ${lines}/>`;
		body = pattern === "stripes" ? up : pattern === "backstripes" ? down : up + down;
	} else if (pattern === "dots") {
		body = twoShapes((x, y) => `<circle cx="${x}" cy="${y}" r="${short(style.dot)}" ${filled}/>`, size);
	} else if (pattern === "rings") {
		size = short(diagonal * 1.2);
		body = twoShapes((x, y) => `<circle cx="${x}" cy="${y}" r="${short(style.dot * 1.6)}" ${lines}/>`, size);
	} else if (pattern === "triangles") {
		// Outlined, with more room than the rings, so it still reads as a triangle.
		size = short(diagonal * 1.5);
		body = twoShapes((x, y) => `<path d="${triangle(x, y, style.dot * 5)}" stroke-linejoin="round" ${lines}/>`, size);
	} else {
		const address = addressOf(pattern);
		const image = address ? imageAt(address, loaded) : null;
		if (!image) return null;

		size = short(style.distance * 1.6 * Math.SQRT2);
		const width = short(style.distance * 1.12);
		body = ownImage(image, style, id, size, (paint) =>
			twoShapes((x, y) => placeImage(image, short(x - width / 2), short(y - width / 2), width, OWN_ANGLE, paint), size)
		);
	}

	return { size, markup: `<rect width="${size}" height="${size}" fill="${fill}"/>${body}` };
};

/**
 * One shape of a pattern for a square in the legend, as a CSS image that grows with the square: a line through the middle, or
 * one dot, ring, triangle or own image. Null for an own image that is still loading.
 */
export const shapeOf = (pattern: string, fill: string, style: TileStyle, id: string, loaded: () => void): string | null => {
	// In a square of 10 by 10, with a line as wide as the pattern looks on a square of about 1em.
	const square = { ...style, width: 0.8, dot: 1.1 };
	const lines = `${linesOf(square)} stroke-linecap="butt"`;
	const filled = filledOf(square);
	let body = "";

	if (pattern === "stripes") body = `<path d="M0,10 L10,0" ${lines}/>`;
	else if (pattern === "backstripes") body = `<path d="M0,0 L10,10" ${lines}/>`;
	else if (pattern === "cross") body = `<path d="M0,10 L10,0 M0,0 L10,10" ${lines}/>`;
	else if (pattern === "dots") body = `<circle cx="5" cy="5" r="1.1" ${filled}/>`;
	else if (pattern === "rings") body = `<circle cx="5" cy="5" r="2.1" ${lines}/>`;
	else if (pattern === "triangles") body = `<path d="${triangle(5, 5.3, 5.2)}" stroke-linejoin="round" ${lines}/>`;
	else {
		const address = addressOf(pattern);
		const image = address ? imageAt(address, loaded) : null;
		if (!image) return null;
		body = ownImage(image, square, id, 10, (paint) => placeImage(image, 1.5, 1.5, 7, OWN_ANGLE, paint));
	}

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="${fill}"/>${body}</svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};
