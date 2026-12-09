// The cuts of a break: through each bar that runs through the squeezed part of the scale, and through the axis, where the scale jumps.
import type { Ask } from "../data";
import type { Box, Mark, Scene, Segment } from "../scene";
import type { BreakSpec } from "./break-specs";

// The cut reaches past the sides of a bar by this share of its width, and slants by this share of its length, as in the published library.
const OVERHANG = 0.09;
const TILT = 0.3;

// How far from the corner the zigzag in the axis is on a scale without zero, in pixels.
const FROM_CORNER = 10;

// The zigzag in the axis line, where the scale jumps or does not start at zero: how long, and how wide, in pixels.
const ZIGZAG_LENGTH = 8;
const ZIGZAG_WIDTH = 6;

// The mask of the shapes of a chart with a break: the gap of each cut through a bar is a hole in it.
const HOLES = "break";

// Larger than any chart: where the shapes show.
const ALL = 100000;

/** A cut from one point to another, as its gap and its two edges over that; the gap covers what is under it, or `holed`, is a hole in the mask of the shapes. `bar` is the key of the bar it cuts. */
const cutMarks = (key: string, row: number, opacity: number, [x1, y1, x2, y2]: number[], gap: number, zigzag: boolean, holed = false, bar?: string): Segment[] =>
	[true, false].map((band) => ({
		kind: "segment",
		key: `${band ? "break-band" : "break"}|${key}`,
		class: band ? (holed ? "tablechart-mask-off" : "tablechart-break-band") : "tablechart-break",
		style: "",
		row,
		opacity,
		x1,
		y1,
		x2,
		y2,
		cut: { gap, zigzag, band },
		...(band && holed ? { into: HOLES } : {}),
		...(bar && !band ? { data: { bar } } : {}),
	}));

/** The shapes in the mask with the holes; the texts, other masks and the cuts themselves are left as they are. */
const holed = (marks: Mark[]): Mark[] => {
	const whole: Box = { kind: "box", key: `${HOLES}|all`, class: "tablechart-mask-on", style: "", row: 0, opacity: 1, x: -ALL, y: -ALL, width: 2 * ALL, height: 2 * ALL, into: HOLES };
	const masked = marks.map((mark) => (mark.kind === "text" || mark.into || mark.mask || mark.key.startsWith("break") ? mark : { ...mark, mask: HOLES }));
	return [whole, ...masked];
};

/** A small zigzag in the axis line, over a band in the background colour that covers the straight line there. */
const zigzagMarks = ([x1, y1, x2, y2]: number[]): Segment[] =>
	[true, false].map((band) => ({
		kind: "segment",
		key: band ? "axis-zigzag-band" : "axis-zigzag",
		class: band ? "tablechart-break-band" : "tablechart-axis tablechart-axis-zigzag",
		style: "",
		row: 0,
		opacity: 1,
		frame: true,
		x1,
		y1,
		x2,
		y2,
		cut: { gap: band ? 3 : ZIGZAG_WIDTH, zigzag: true, band, inline: true },
	}));

/** The two ends of the cut through a bar, across it in the middle of the gap. */
const throughBar = (box: Box, middle: number, across: boolean, zigzag: boolean): number[] => {
	const thickness = across ? box.height : box.width;
	const over = thickness * OVERHANG;
	const tilt = zigzag ? 0 : (thickness + 2 * over) * TILT;
	if (across) return [middle - tilt / 2, box.y - over, middle + tilt / 2, box.y + box.height + over];
	return [box.x - over, middle + tilt / 2, box.x + box.width + over, middle - tilt / 2];
};

/** The bars that run through the gap, one per place, so a stack is cut once. */
const crossing = (scene: Scene, [one, two]: [number, number], across: boolean): Box[] => {
	const seen = new Set<number>();

	return scene.marks.filter((mark): mark is Box => {
		if (mark.kind !== "box" || mark.into || mark.opacity <= 0) return false;
		const [start, length, place] = across ? [mark.x, mark.width, mark.y] : [mark.y, mark.height, mark.x];
		if (start >= Math.min(one, two) || start + length <= Math.max(one, two) || seen.has(Math.round(place))) return false;
		seen.add(Math.round(place));
		return true;
	});
};

/** The scene with the cuts of its break, and a cut through its axis where the scale jumps or does not start at zero. */
export const withBreaks = (scene: Scene, spec: BreakSpec | null, ask: Ask): Scene => {
	const value = scene.value;
	const plot = scene.plot;
	if (!value || !plot) return scene;

	const { across, cut } = value;
	const at = value.atOf(0);
	const zigzag = spec?.zigzag ?? false;
	const marks: Mark[] = [];
	let jump: number | null = null;

	if (cut) {
		const one = at(cut.squeeze.gap);
		const two = one + (across ? cut.gap : -cut.gap);
		jump = (one + two) / 2;

		for (const box of crossing(scene, [one, two], across)) {
			// A stack keeps its cut, whichever part it goes through.
			const key = ask.stacked ? `${box.row}` : `${box.source?.series ?? 0}|${box.row}`;
			marks.push(...cutMarks(key, box.row, box.opacity, throughBar(box, jump, across, zigzag), cut.gap, zigzag, true, box.key));
		}
	}

	// Where the axis goes on under its lowest number to the baseline, between the two; else just past the lowest number.
	const low = value.low ?? 0;
	const under = across ? 0 : plot.bottom - at(low);
	// Asked for on its own, or on a scale that does not start at zero, near the corner; not where it fits the prices.
	// With its lowest number at the baseline, the axis already shows where it starts.
	const asked = !!spec && spec.from === null && spec.to === null;
	const corner = asked || (!!ask.axis && low > 0 && !ask.floats && under >= 2 * FROM_CORNER);
	const nearCorner = under >= 2 * FROM_CORNER ? at(low) + under / 2 : at(low) + (across ? FROM_CORNER : -FROM_CORNER);
	const place = jump ?? (corner ? nearCorner : null);

	// A small zigzag in the axis line, where the scale jumps or near the corner.
	if (place !== null && (ask.axis || corner)) {
		const edge = across ? plot.bottom : ask.axis === "right" ? plot.right : plot.left;
		const half = ZIGZAG_LENGTH / 2;
		marks.push(...zigzagMarks(across ? [place - half, edge, place + half, edge] : [edge, place + half, edge, place - half]));
	}

	if (!marks.length) return scene;
	const firstText = scene.marks.findIndex((mark) => mark.kind === "text");
	const insertAt = firstText < 0 ? scene.marks.length : firstText;
	const all = [...scene.marks.slice(0, insertAt), ...marks, ...scene.marks.slice(insertAt)];
	return { ...scene, marks: marks.some((mark) => mark.into) ? holed(all) : all };
};
