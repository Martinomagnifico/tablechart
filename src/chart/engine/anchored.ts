// A number that cannot be seen at one end of a move keeps the place it has at the other, next to its mark, so it comes and goes alike.
import type { Text } from "../scene";

/** A number round a middle stays as far from it as the seen end, at the angle of its own slice, so it turns with that slice. */
const turnedFrom = (seen: Text, hidden: Text, [middleX, middleY]: [number, number], angle: number): Text => {
	const reach = Math.hypot(seen.x - (seen.around?.[0] ?? middleX), seen.y - (seen.around?.[1] ?? middleY));
	return { ...hidden, x: middleX + Math.sin(angle) * reach, y: middleY - Math.cos(angle) * reach };
};

const offsetFrom = (seen: Text, hidden: Text): Text => {
	if (hidden.around && hidden.angle !== undefined) return turnedFrom(seen, hidden, hidden.around, hidden.angle);
	if (!seen.anchor || !hidden.anchor) return { ...hidden, x: seen.x, y: seen.y };
	return { ...hidden, x: hidden.anchor[0] + seen.x - seen.anchor[0], y: hidden.anchor[1] + seen.y - seen.anchor[1] };
};

/**
 * The ends of a text: one end that cannot be seen is as far from its anchor as the end that can, so it moves with its mark as it
 * fades, in either direction. Without an anchor it is at the place of the other end. At the build and for the frame, as they are.
 */
export const anchoredEnds = (from: Text, to: Text): [Text, Text] => {
	if (from.late || to.frame || to.slides || !from.opacity === !to.opacity) return [from, to];
	return from.opacity ? [from, offsetFrom(from, to)] : [offsetFrom(to, from), to];
};
