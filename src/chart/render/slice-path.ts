// A slice of a ring or pie as one path: its sides parallel to the gap next to them, and rounded corners, so it needs no mask.
import { arcPath } from "./paths";

export interface SliceShape {
	cx: number;
	cy: number;
	inner: number;
	outer: number;

	/** Angles in radians, clockwise from the top. */
	start: number;
	span: number;

	/** The width of the gap between two slices, and the radius of the corners, in pixels: where it starts, and where it ends if other. */
	gap?: number;
	corner?: number;
	cornerEnd?: number;

	/** The end radius of the slice before it, so its start curves round that end, one gap away, as a track does. */
	follow?: number;
}

type Spot = [number, number];

const TURN = 2 * Math.PI;

const short = (value: number): string => String(Math.round(value * 100) / 100);

const spot = ([x, y]: Spot): string => `${short(x)},${short(y)}`;

// ---------------------------------------------------------------------------------------------------------------------------------

/** One side of a slice: a line `half` away from the line out from the middle at `angle`, on the side `side` (1 after it, -1 before). */
interface Side {
	angle: number;
	side: 1 | -1;
}

/** A spot `along` the line out from the middle at the angle of a side, and `across` it towards the slice. */
const sideSpot = (cx: number, cy: number, { angle, side }: Side, along: number, across: number): Spot => [
	cx + Math.sin(angle) * along + Math.cos(angle) * across * side,
	cy - Math.cos(angle) * along + Math.sin(angle) * across * side,
];

/** Whether the arc from `from` to `to` round `centre` goes clockwise on the screen. */
const clockwise = (centre: Spot, from: Spot, to: Spot): boolean =>
	(from[0] - centre[0]) * (to[1] - centre[1]) - (from[1] - centre[1]) * (to[0] - centre[0]) > 0;

/** Where a side meets a circle through a corner: its spot on the side, on the circle, and its middle; null if they do not meet. */
const cornerOf = (cx: number, cy: number, side: Side, half: number, radius: number, round: number, outside: boolean): [Spot, Spot, Spot] | null => {
	const reach = outside ? radius - round : radius + round;
	const along = Math.sqrt(reach ** 2 - (half + round) ** 2);
	if (!(along > 0)) return null;
	const middle = sideSpot(cx, cy, side, along, half + round);
	const onCircle: Spot = [cx + ((middle[0] - cx) * radius) / reach, cy + ((middle[1] - cy) * radius) / reach];
	return [sideSpot(cx, cy, side, along, half), onCircle, middle];
};

const angleOf = (cx: number, cy: number, [x, y]: Spot): number => Math.atan2(x - cx, cy - y);

/** Where the circle round `middle` with radius `round` meets the circle of the ring, on the side clockwise from it. */
const meeting = (cx: number, cy: number, radius: number, middle: Spot, round: number): Spot | null => {
	const [dx, dy] = [middle[0] - cx, middle[1] - cy];
	const distance = Math.hypot(dx, dy);
	const towards = (distance ** 2 + radius ** 2 - round ** 2) / (2 * distance);
	const across = Math.sqrt(radius ** 2 - towards ** 2);
	if (!(distance > 0) || !(across >= 0)) return null;
	const base: Spot = [cx + (dx * towards) / distance, cy + (dy * towards) / distance];
	const spots: Spot[] = [-1, 1].map((sign) => [base[0] - (dy * across * sign) / distance, base[1] + (dx * across * sign) / distance]);
	const from = angleOf(cx, cy, middle);
	return spots.find((one) => (((angleOf(cx, cy, one) - from) % TURN) + TURN) % TURN < Math.PI) ?? null;
};

/**
 * The start of a slice that follows the round corner of the slice before it: a hollow curve round the middle of that corner, one gap
 * further out, as [its spot on the side, on the circle, the middle], and its radius; null for a corner that is not round.
 */
const followOf = (cx: number, cy: number, angle: number, half: number, radius: number, round: number, outside: boolean): [[Spot, Spot, Spot], number] | null => {
	if (round <= 0) return null;
	const before = cornerOf(cx, cy, { angle, side: -1 }, half, radius, round, outside);
	if (!before) return null;
	const reach = outside ? radius - round : radius + round;
	const along = Math.sqrt(reach ** 2 - (half + round) ** 2);
	const onCircle = meeting(cx, cy, radius, before[2], round + 2 * half);
	return onCircle ? [[sideSpot(cx, cy, { angle, side: 1 }, along, half), onCircle, before[2]], round + 2 * half] : null;
};

/** The turn from `from` to `to`, clockwise; on a narrow slice, a hair back where two corners meet is none. */
const turnOf = (from: number, to: number, span: number): number => {
	const turn = (((to - from) % TURN) + TURN) % TURN;
	return span < Math.PI && turn > TURN - 1e-6 ? 0 : turn;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Along a circle from `fromAngle` to `to`, split in two over half a turn so nearly full circles never collapse to one point. */
const along = (cx: number, cy: number, radius: number, fromAngle: number, to: Spot, turn: number, forward: boolean): string => {
	const sweep = forward ? 1 : 0;
	if (turn <= Math.PI) return `A${short(radius)},${short(radius)} 0 0 ${sweep} ${spot(to)}`;
	const midAngle = fromAngle + (forward ? turn / 2 : -turn / 2);
	const mid: Spot = [cx + Math.sin(midAngle) * radius, cy - Math.cos(midAngle) * radius];
	return `A${short(radius)},${short(radius)} 0 0 ${sweep} ${spot(mid)}A${short(radius)},${short(radius)} 0 0 ${sweep} ${spot(to)}`;
};

const round = (radius: number, centre: Spot, from: Spot, to: Spot): string =>
	radius > 0 ? `A${short(radius)},${short(radius)} 0 0 ${clockwise(centre, from, to) ? 1 : 0} ${spot(to)}` : "";

/** The inner end of a slice that is too narrow for its inner edge: where its two sides meet, or near the middle on a large slice. */
const innerEnd = (cx: number, cy: number, first: Side, last: Side, half: number, span: number): Spot[] => {
	if (span < Math.PI) {
		const middle = first.angle + span / 2;
		const reach = half / Math.sin(span / 2);
		return [[cx + Math.sin(middle) * reach, cy - Math.cos(middle) * reach]];
	}

	return [sideSpot(cx, cy, last, 0, half), sideSpot(cx, cy, first, 0, half)];
};

/** The path of a slice; empty if it has no span, or is too narrow to show beside its gaps. */
export const slicePath = (shape: SliceShape): string => {
	const { cx, cy, inner, outer, start, span } = shape;
	const half = (shape.gap ?? 0) / 2;
	if (span <= 0) return "";
	if (span >= TURN - 1e-6 || (!half && !shape.corner && !shape.cornerEnd && !shape.follow)) return arcPath(shape);

	const first: Side = { angle: start, side: 1 };
	const last: Side = { angle: start + span, side: -1 };

	// As round as asked, inside as much smaller as the ring is; no more than half the ring is thick, or than lets the two corners of an edge meet.
	const spread = Math.sin(Math.min(span / 2, Math.PI / 2));
	const outerMost = (outer * spread - half) / (1 + spread);
	const innerMost = inner > half && spread < 1 ? (inner * spread - half) / (1 - spread) : Number.POSITIVE_INFINITY;
	const cornersFor = (asked: number): [number, number] => [
		Math.max(0, Math.min(asked, (outer - inner) / 2, outerMost)),
		Math.max(0, Math.min((asked * inner) / outer, (outer - inner) / 2, innerMost)),
	];
	const [ownCorner, ownInnerCorner] = cornersFor(shape.corner ?? 0);
	const [endCorner, endInnerCorner] = cornersFor(shape.cornerEnd ?? shape.corner ?? 0);

	// After a round end, the start curves round it; the corners of the slice before are as large as half the ring allows.
	const asked = shape.follow ?? 0;
	const outerFollow = followOf(cx, cy, start, half, outer, Math.min(asked, (outer - inner) / 2), true);
	const innerFollow = inner > half ? followOf(cx, cy, start, half, inner, Math.min((asked * inner) / outer, (outer - inner) / 2), false) : null;
	const corner = outerFollow ? outerFollow[1] : ownCorner;
	const innerCorner = innerFollow ? innerFollow[1] : ownInnerCorner;

	// Where the sides meet the outer edge; a slice too narrow there has no path.
	const outerFirst = outerFollow ? outerFollow[0] : cornerOf(cx, cy, first, half, outer, corner, true);
	const outerLast = cornerOf(cx, cy, last, half, outer, endCorner, true);
	if (!outerFirst || !outerLast) return "";
	// A start that follows a round end reaches back round it, so the edges may be longer than the span.
	const backOf = (spot: Spot) => ((((start - angleOf(cx, cy, spot)) % TURN) + TURN + Math.PI) % TURN) - Math.PI;
	const outerBack = outerFollow ? Math.max(0, backOf(outerFirst[1])) : 0;
	const outerStart = angleOf(cx, cy, outerFirst[1]);
	const outerTurn = turnOf(outerStart, angleOf(cx, cy, outerLast[1]), span + outerBack);
	if (outerTurn > span + outerBack) return "";

	let path = `M${spot(outerFirst[1])}${along(cx, cy, outer, outerStart, outerLast[1], outerTurn, true)}${round(endCorner, outerLast[2], outerLast[1], outerLast[0])}`;

	// The inner edge, if the slice is wide enough there; else the point where its sides meet.
	const innerLast = inner > half ? cornerOf(cx, cy, last, half, inner, endInnerCorner, false) : null;
	const innerFirst = innerFollow ? innerFollow[0] : inner > half ? cornerOf(cx, cy, first, half, inner, innerCorner, false) : null;
	const innerEndAngle = innerLast ? angleOf(cx, cy, innerLast[1]) : 0;
	const innerBack = innerFollow && innerFirst ? Math.max(0, backOf(innerFirst[1])) : 0;
	const innerTurn = innerLast && innerFirst ? turnOf(angleOf(cx, cy, innerFirst[1]), innerEndAngle, span + innerBack) : Number.POSITIVE_INFINITY;

	if (innerLast && innerFirst && innerTurn <= span + innerBack) {
		path += `L${spot(innerLast[0])}${round(endInnerCorner, innerLast[2], innerLast[0], innerLast[1])}${along(cx, cy, inner, innerEndAngle, innerFirst[1], innerTurn, false)}`;
		path += `${round(innerCorner, innerFirst[2], innerFirst[1], innerFirst[0])}`;
	} else {
		const ends = innerEnd(cx, cy, first, last, half, span);
		if (span < Math.PI && Math.hypot(ends[0][0] - cx, ends[0][1] - cy) >= outer - Math.max(corner, endCorner)) return "";
		path += ends.map((one) => `L${spot(one)}`).join("");
	}

	return `${path}L${spot(outerFirst[0])}${round(corner, outerFirst[2], outerFirst[0], outerFirst[1])}Z`;
};
