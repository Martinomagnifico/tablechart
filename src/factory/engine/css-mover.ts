// The CSS driver: each mark gets a transition to where it goes, and the browser moves it. The same rules as the JavaScript driver.
import type { Motion, Moving } from "../render/draw";
import type { Mark, Scene, Timing } from "../scene";
import { FRAME_FADE, TEXT_IN } from "./blend";
import type { Mover } from "./mover";
import { type Pair, pairsOf } from "./pairs";

// The ease of the JavaScript driver, 1 - (1 - t)³, as a curve.
const EASE_OUT = "cubic-bezier(0.33, 1, 0.68, 1)";

/** Where a mark starts and ends: one that fades where it is does not move, and a point grows from nothing or shrinks to it. */
const endsOf = ({ from, to }: Pair): [Mark, Mark] => {
	let [start, end] = [from, to];
	if (to.stay && !to.opacity) end = { ...from, opacity: 0 };
	if (from.stay && !from.opacity) start = { ...to, opacity: 0 };
	if (start.kind === "point" && !start.opacity) start = { ...start, size: 0 };
	if (end.kind === "point" && !end.opacity) end = { ...end, size: 0 };
	return [start, end];
};

/** The opacity of a text: at the build a value comes once its mark has nearly settled; numbers of an axis and names cross-fade. */
const textFade = (from: Mark, to: Mark, duration: number, delay: number, ease: string): string => {
	const coming = to.opacity > from.opacity;
	const [start, end] = TEXT_IN;
	const fade = (share: number, wait: number) => `${duration * share}ms linear ${delay + duration * wait}ms`;
	if (to.frame) return coming ? fade(FRAME_FADE, 1 - FRAME_FADE) : fade(FRAME_FADE, 0);
	if (coming && from.kind === "text" && from.late) return fade(end - start, start);
	return `${duration}ms ${ease} ${delay}ms`;
};

/** How a mark of `pair` moves; a resize moves nothing and only fades. */
const motionOf = (pair: Pair, timing: Timing): Motion => {
	const duration = timing.duration * pair.length;
	const delay = (pair.delays[0] ?? 0) * timing.duration;
	const curve = pair.ease ?? timing.ease ?? EASE_OUT;
	const ease = `${duration}ms ${curve} ${delay}ms`;
	if (timing.keepClock) return { transition: `opacity ${ease}, visibility ${ease}`, duration: 0, delay: 0 };
	if (pair.to.kind !== "text") return { transition: `all ${ease}`, duration, delay };
	const fade = textFade(pair.from, pair.to, duration, delay, curve);
	return { transition: `transform ${ease}, opacity ${fade}, visibility ${fade}`, duration, delay };
};

export const cssMover = (paint: (scene: Scene, moving: Moving, coming?: ReadonlySet<string>) => void, flush: () => void): Mover => {
	let goal: Scene | null = null;
	let timer = 0;

	// What was written last: during a move its ends, such as a point that shrinks to nothing, else the goal.
	let written: Scene | null = null;
	let moving = false;
	const still: Moving = () => ({ transition: "none", duration: 0, delay: 0 });

	// A copy of each mark is written again, also one that is the same, so a transition that runs ends at once.
	const finish = () => {
		clearTimeout(timer);
		moving = false;
		written = goal;
		if (goal) paint({ ...goal, marks: goal.marks.map((mark) => ({ ...mark })) }, still);
	};

	const go = (target: Scene, from: Scene | null = null, timing: Timing | null = null) => {
		clearTimeout(timer);
		const start = from ?? written;
		const running = moving && !from ? new Set(written?.marks) : null;
		goal = target;
		written = target;
		moving = false;

		if (!timing || !start) {
			paint(target, still);
			return;
		}

		// Where each mark starts is written at once, then where it goes with its transition; what goes is left out at the end.
		const pairs = pairsOf(start, target);
		// A mark that is on its way keeps going from where the browser has it, so a quick second click moves everything alike.
		const ends = pairs.map((pair): [Mark, Mark] => {
			const [first, last] = endsOf(pair);
			return [running?.has(pair.from) ? pair.from : first, last];
		});

		const byKey = new Map(pairs.map((pair): [string, Pair] => [pair.to.key, pair]));
		const coming = new Set(ends.flatMap(([, last]) => (last.opacity ? [last.key] : [])));
		paint({ ...target, marks: ends.map(([first]) => first) }, still, coming);
		flush();
		written = { ...target, marks: ends.map(([, last]) => last) };
		paint(written, (mark) => motionOf(byKey.get(mark.key) as Pair, timing));
		moving = true;

		const last = pairs.reduce((latest, { delays, length }) => Math.max(latest, (delays[0] ?? 0) + length), 1);

		timer = window.setTimeout(() => {
			moving = false;
			written = target;
			paint(target, still);
		}, last * timing.duration);
	};

	return { go, finish, shown: () => goal };
};
