// Where a move starts. A toggle starts from what is on the screen; a build and a resize each start from a scene of their own.
import type { Mark, Scene } from "../scene";

const byKey = (scene: Scene | null): Map<string, Mark> => new Map((scene?.marks ?? []).map((mark): [string, Mark] => [mark.key, mark]));

/** A text at the place it has in `ends`, so it fades in or out where it is and does not move; a value waits for its mark. */
const placedAsIn = (ends: Map<string, Mark>, mark: Mark, late = true): Mark => {
	const end = ends.get(mark.key);
	return mark.kind === "text" && end?.kind === "text" ? { ...mark, x: end.x, y: end.y, around: end.around, angle: end.angle, late: late && !mark.frame } : mark;
};

/** A build or rebuild starts with the values where they rest, the frame (such as the names) as it is on the screen, and every text at its end. */
export const buildStart = (empty: Scene, shown: Scene | null, target: Scene): Scene => {
	const frame = new Map([...byKey(shown)].filter(([, mark]) => mark.frame));
	const ends = byKey(target);
	return { ...empty, marks: empty.marks.map((mark) => placedAsIn(ends, (mark.frame && frame.get(mark.key)) || mark)) };
};

/** A step forward starts from the screen, with each number that arrives at its end, fading in once its mark has nearly settled (not on a line). */
export const stepStart = (shown: Scene | null, target: Scene, late = true): Scene | null => {
	if (!shown) return null;
	const ends = byKey(target);
	const arrives = (mark: Mark) => mark.kind === "text" && !mark.frame && !mark.opacity && !!ends.get(mark.key)?.opacity;
	return { ...shown, marks: shown.marks.map((mark) => (arrives(mark) ? placedAsIn(ends, mark, late) : mark)) };
};

/** A resize starts with every mark at its new place, as visible as it is on the screen: only what comes or goes fades. */
export const resizeStart = (shown: Scene | null, target: Scene): Scene => {
	const before = byKey(shown);
	return { ...target, marks: target.marks.map((mark) => ({ ...mark, opacity: before.get(mark.key)?.opacity ?? 0 })) };
};
