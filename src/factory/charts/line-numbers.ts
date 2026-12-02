// Which side of its line the number of a point tries first, as in the published library: above, or below for a value under zero
// or under a dip; of two lines, the higher point above and the lower one below. Where on that side follows from the open angle of
// the line (`point-angles.ts`), and the number can take the other side too.
export type Side = "above" | "below";

export interface NumberAsk {
	/** Per series that is on: its heights on the page and its values, null where missing. */
	lines: { ys: number[]; values: (number | null)[] }[];

	/** On an area, a number stays away from zero, as below a point it would be inside the area. */
	area: boolean;
}

const flip = (side: Side): Side => (side === "above" ? "below" : "above");

/** One line, or one of two where the other has no value: away from zero, and on a line, away from the inside of a dip or peak. */
const alone = ({ values }: NumberAsk["lines"][number], row: number, area: boolean): Side => {
	const [before, value, after] = [values[row - 1] ?? null, values[row] ?? 0, values[row + 1] ?? null];
	const away: Side = value < 0 ? "below" : "above";
	if (area || before === null || after === null) return away;
	const inside = away === "above" ? before > value && after > value : before < value && after < value;
	return inside ? flip(away) : away;
};

/** Of two lines, the higher point has its number above and the lower one below. */
const ofTwo = (ask: NumberAsk, index: number, row: number): Side => {
	const [own, other] = [ask.lines[index], ask.lines[1 - index]];
	if (other.values[row] === null) return alone(own, row, ask.area);
	return own.ys[row] < other.ys[row] || (own.ys[row] === other.ys[row] && index === 0) ? "above" : "below";
};

/** Per line that is on, per row: its two sides, the first one first; none without a value. With more than two lines, above. */
export const numberSides = (ask: NumberAsk): Side[][][] =>
	ask.lines.map((line, index) =>
		line.values.map((value, row) => {
			if (value === null) return [];
			const first = ask.lines.length > 2 ? (value < 0 ? "below" : "above") : ask.lines.length === 2 ? ofTwo(ask, index, row) : alone(line, row, ask.area);
			return [first, flip(first)];
		})
	);
