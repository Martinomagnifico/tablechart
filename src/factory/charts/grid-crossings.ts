// Dotted or dashed gridlines both ways meet at a gap, not at two dots that half cover each other: each gridline is cut into
// pieces between the crossings, and the gaps of each piece stretch so that whole patterns fit, with half a gap at each end.
import type { Segment } from "../scene";

const NEAR = 0.5;

/** The pattern stretched to `length`, and how far it starts before the piece, so it begins with half its last gap. */
const fitted = (dash: number[], length: number): { dash: number[]; offset: number } => {
	const pattern = dash.length % 2 ? [...dash, ...dash] : dash;
	const dashes = pattern.reduce((sum, part, index) => (index % 2 ? sum : sum + part), 0);
	const gaps = pattern.reduce((sum, part, index) => (index % 2 ? sum + part : sum), 0);
	const count = Math.max(1, Math.round(length / (dashes + gaps)));
	const stretch = Math.max(0, length / count - dashes) / gaps;
	const stretched = pattern.map((part, index) => (index % 2 ? part * stretch : part));
	return { dash: stretched, offset: -(stretched[stretched.length - 1] ?? 0) / 2 };
};

/** The places along a line from `start` to `end` where it is crossed, with its ends. */
const stopsOf = (start: number, end: number, crossings: number[]): number[] => {
	const [low, high] = [Math.min(start, end), Math.max(start, end)];
	const inside = crossings.filter((at) => at > low + NEAR && at < high - NEAR);
	return [...new Set([low, ...inside, high])].sort((first, second) => first - second);
};

const pieceOf = (gridline: Segment, dash: number[], from: number, to: number, index: number): Segment => {
	const upright = Math.abs(gridline.x1 - gridline.x2) < NEAR;
	const fit = fitted(dash, to - from);
	const ends = upright ? { y1: from, y2: to } : { x1: from, x2: to };
	const style = `stroke-dasharray:${fit.dash.map((part) => part.toFixed(2)).join(" ")};stroke-dashoffset:${fit.offset.toFixed(2)}`;
	return { ...gridline, ...ends, key: `${gridline.key}|${index}`, style, span: false };
};

/**
 * The gridlines in pieces between the places where they cross: `across` are the levels of lines across, `up` the places of
 * lines up. Solid gridlines (an empty `dash`) stay as they are.
 */
export const gridCrossings = (grid: Segment[], dash: number[], across: number[], up: number[]): Segment[] => {
	const pattern = dash.length % 2 ? [...dash, ...dash] : dash;
	if (!pattern.some((part, index) => index % 2 === 1 && part > 0)) return grid;

	return grid.flatMap((gridline) => {
		const upright = Math.abs(gridline.x1 - gridline.x2) < NEAR;
		const stops = upright ? stopsOf(gridline.y1, gridline.y2, across) : stopsOf(gridline.x1, gridline.x2, up);
		return stops.slice(1).map((to, index) => pieceOf(gridline, dash, stops[index], to, index));
	});
};
