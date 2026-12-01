// Where the number of each point of a line goes, as in the published library: above its point or below it.
import { avoidCollisions, type Box, overlaps } from "../../js/layout/collision";

export type Place = "above" | "below";

export interface NumberAsk {
	xs: number[];

	/** Per series that is on: its heights, its values (null where missing) and the width of each number. */
	lines: { series: number; ys: number[]; values: (number | null)[]; widths: number[] }[];

	/** The height of a number, the space between a point and its number, and the area the numbers stay in. */
	height: number;
	gap: number;
	frame: Box;

	/** An area chart, where a number under its point may not cross the baseline at `baseline`. */
	area: boolean;
	baseline: number;
}

const flip = (place: Place): Place => (place === "above" ? "below" : "above");

/** The box of a number at a point, above or below it. */
const boxAt = (x: number, y: number, width: number, place: Place, ask: NumberAsk): Box => [
	x - width / 2,
	place === "above" ? y - ask.gap - ask.height : y + ask.gap,
	width,
	ask.height,
];

/** How much of the line next to a point runs through its number: at a dip, the line runs through the number above it. */
const crossings = (line: NumberAsk["lines"][number], row: number, place: Place, ask: NumberAsk): number => {
	const box = boxAt(ask.xs[row], line.ys[row], line.widths[row], place, ask);
	if (box[1] + ask.height > ask.frame[1] + ask.frame[3]) return Number.POSITIVE_INFINITY;

	const pieces = [row - 1, row + 1].flatMap((next): Box[] => {
		if (next < 0 || next >= ask.xs.length || line.values[next] === null) return [];
		const [x1, y1, x2, y2] = [ask.xs[row], line.ys[row], ask.xs[next], line.ys[next]];
		const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 3));
		return Array.from({ length: steps + 1 }, (_none, index): Box => [x1 + ((x2 - x1) * index) / steps, y1 + ((y2 - y1) * index) / steps, 0, 0]);
	});

	return pieces.filter((piece) => overlaps(piece, box)).length;
};

/** One line, or one of two where the other has no value: away from zero, on the side its line crosses least. */
const alone = (line: NumberAsk["lines"][number], row: number, ask: NumberAsk): Place => {
	const value = line.values[row] ?? 0;
	const away: Place = value < 0 ? "below" : "above";
	if (ask.area) return away;
	return crossings(line, row, away, ask) <= crossings(line, row, flip(away), ask) ? away : flip(away);
};

/** Of two lines, the higher point has its number above and the lower one below; in an area, not across the baseline. */
const ofTwo = (ask: NumberAsk, index: number, row: number): Place => {
	const [own, other] = [ask.lines[index], ask.lines[1 - index]];
	if (other.values[row] === null) return alone(own, row, ask);
	if (own.ys[row] < other.ys[row] || (own.ys[row] === other.ys[row] && index === 0)) return "above";
	if (ask.area && (own.values[row] ?? 0) >= 0 && own.ys[row] + ask.gap + ask.height > ask.baseline) return "above";
	return "below";
};

/** With more than two lines, per row the highest value first: above or below, wherever it covers no point or number; null if neither. */
const crowded = (ask: NumberAsk): (Place | null)[][] => {
	const items = ask.xs
		.flatMap((_x, row) => ask.lines.map((line, index) => ({ index, row, value: line.values[row] })))
		.filter((item): item is { index: number; row: number; value: number } => item.value !== null)
		.sort((first, second) => first.row - second.row || second.value - first.value || first.index - second.index);

	const placesOf = (value: number): Place[] => (value < 0 ? ["below", "above"] : ["above", "below"]);

	const candidates = items.map(({ index, row, value }) =>
		placesOf(value).map((place) => boxAt(ask.xs[row], ask.lines[index].ys[row], ask.lines[index].widths[row], place, ask))
	);

	const points = ask.lines.flatMap((line) => line.ys.flatMap((y, row): Box[] => (line.values[row] === null ? [] : [[ask.xs[row] - 4, y - 4, 8, 8]])));
	const chosen = avoidCollisions(candidates, points, ask.frame);
	const places = ask.lines.map((line) => line.values.map((): Place | null => null));
	items.forEach(({ index, row, value }, order) => {
		const pick = chosen[order];
		places[index][row] = pick === null ? null : placesOf(value)[pick];
	});

	return places;
};

/** Per line that is on, per row: where its number goes, or null where it has no room or no value. */
export const numberPlaces = (ask: NumberAsk): (Place | null)[][] => {
	if (ask.lines.length > 2) return crowded(ask);
	return ask.lines.map((line, index) =>
		line.values.map((value, row) => {
			if (value === null) return null;
			return ask.lines.length === 2 ? ofTwo(ask, index, row) : alone(line, row, ask);
		})
	);
};
