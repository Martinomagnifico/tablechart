// A reference line that moves in a toggle has its gaps where the texts are on each frame, not where they end up: a gap for a number
// that is still far away would look like a hole in the line, and a number that is there would get none.
import { CATEGORIES_CLASS, HOLE_CLASS, VALUE_CLASS, VIEWBOX_WIDTH } from "../../config";
import type { Box } from "../../layout/collision";
import { rectBox } from "../../draw/svg";
import { piecesOf } from "../../layout/gaps";
import type { ChartState } from "../../types";
import { eachFrame } from "./animate";

const TEXTS = `.${VALUE_CLASS}, .${CATEGORIES_CLASS}[data-place="beside"] > *`;

// Each text as a hole, as the layout makes them: the height of its letters, and a little room around it.
const textBoxes = (state: ChartState, unit: number): Box[] => {
	const plot = state.plot.getBoundingClientRect();
	const style = getComputedStyle(state.plot);
	const lines = Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize) || 1.2;

	return Array.from(state.plot.querySelectorAll<HTMLElement>(TEXTS)).flatMap((text): Box[] => {
		if (text.dataset.place === "none" || text.hidden || text.hasAttribute("data-left-out")) return [];
		const bounds = text.getBoundingClientRect();
		if (!bounds.width) return [];

		const tall = (bounds.height * unit) / lines;
		const y = (bounds.top - plot.top) * unit + (bounds.height * unit - tall) / 2 - unit;
		const width = bounds.width * unit + 6 * unit;

		// A number that fades out closes its gap as it fades, so the line grows back under it instead of at once at the end.
		const shown = text.hasAttribute("data-ghost") ? Number(getComputedStyle(text).opacity) : 1;
		const left = (bounds.left - plot.left) * unit - 3 * unit + (width * (1 - shown)) / 2;
		return [[left, y, width * shown, tall + 2 * unit]];
	});
};

// The holes under the labels, which move frame by frame with their labels.
const badgeBoxes = (state: ChartState): Box[] =>
	Array.from(state.svg.querySelectorAll(`rect.${HOLE_CLASS}[data-for="badge"]`), rectBox);

/** Gives a moving reference line, on each frame, its gaps around the texts and labels where they are then, until `done`. */
export const followGaps = (state: ChartState, line: SVGGraphicsElement, duration: number, done: () => void): void => {
	const ends = /M(-?[\d.]+),(-?[\d.]+)([HV])(-?[\d.]+)/.exec(line.getAttribute("data-whole") ?? "");
	if (!ends) return done();

	const [x1, y1] = [Number(ends[1]), Number(ends[2])];
	const [x2, y2] = ends[3] === "H" ? [Number(ends[4]), y1] : [x1, Number(ends[4])];

	// The line where it is now: its place plus the shift it has on this frame.
	const write = () => {
		const unit = VIEWBOX_WIDTH / (state.plot.getBoundingClientRect().width || 1);
		const { e: shiftX, f: shiftY } = line.transform.baseVal.consolidate()?.matrix ?? { e: 0, f: 0 };
		const boxes = [...textBoxes(state, unit), ...badgeBoxes(state)].map(([x, y, width, height]): Box => [x - shiftX, y - shiftY, width, height]);
		line.setAttribute("d", piecesOf(x1, y1, x2, y2, boxes, Number(line.dataset.period) || 0));
	};

	eachFrame(duration, write, done, () => line.isConnected);
};
