// Where the number of a point on a line goes: in the middle of the open angle the line leaves at the point, above or below it.
// The line to the point before and the line to the point after split the room around the point in two; the middle of each part
// is as far from the line as a number can be, straight up on a peak and up and to the left on a line that rises.
import type { Place } from "../scene";
import type { Side } from "./line-numbers";

const TURN = 2 * Math.PI;

// Directions tried in an open angle, from its middle out in small steps, as shares of half of it, so the last stay clear of the line.
const SHARES = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8];

// A number at an angle that is clearly more across than up keeps more room from other numbers beside it.
const ACROSS = 0.7;

export interface Around {
	/** The point, and the points before and after it on its line, if there are. */
	point: [number, number];
	before?: [number, number];
	after?: [number, number];

	/** The sides it can take, the first one first: its open angle above the line, or below it. */
	sides: Side[];

	/** The space between a point and its number, and the size of the number. */
	gap: number;
	width: number;
	height: number;
}

/** The direction from `from` to `to`, in radians, counted up from the right, as on paper. */
const directionOf = ([fromX, fromY]: [number, number], [toX, toY]: [number, number]): number => Math.atan2(fromY - toY, toX - fromX);

/** The open angles at the point, each as its start and its size: above the line first, then below it. */
const openAngles = ({ point, before, after }: Around): Record<Side, [number, number]> => {
	const ahead = after ? directionOf(point, after) : 0;
	const back = before ? directionOf(point, before) : Math.PI;
	const behind = back < 0 ? back + TURN : back;
	const above = behind - ahead;
	return { above: [ahead, above], below: [behind, TURN - above] };
};

/**
 * The places of the number of a point, on the first side first: from the middle of its open angle out. At an angle, the number
 * is as far from its point as it would be above it, or beside it, so it comes closer in height as it moves to the side.
 */
export const anglePlaces = (around: Around): Place[] => {
	const angles = openAngles(around);
	const [x, y] = around.point;
	const [across, up] = [around.width / 2 + around.gap, around.height / 2 + around.gap];

	// Straight above or below comes last on its side, for a number that is better upright, such as over a column as wide as it.
	return around.sides.flatMap((side) => {
		const [start, size] = angles[side];
		const angled = SHARES.map((share): Place => {
			const angle = start + size / 2 + (share * size) / 2;
			return { x: x + Math.cos(angle) * across, y: y - Math.sin(angle) * up, aside: Math.abs(Math.cos(angle)) > ACROSS };
		});
		return [...angled, { x, y: y + (side === "above" ? -up : up), straight: true }];
	});
};
