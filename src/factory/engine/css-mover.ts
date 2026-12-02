// The CSS driver: each mark gets a transition to where it goes, and the browser moves it. The same rules as the JavaScript driver.
import type { Motion, Moving } from "../render/draw";
import type { Mark, Scene, Timing } from "../scene";
import { FRAME_FADE, HALO_IN, TEXT_IN } from "./blend";
import type { Mover } from "./mover";
import { type Pair, pairsOf } from "./pairs";
import { sceneAt } from "./scene-at";
import { anchoredEnds } from "./anchored";

// The ease of the JavaScript driver, 1 - (1 - t)³, as a curve.
const EASE_OUT = "cubic-bezier(0.33, 1, 0.68, 1)";

/** Where a mark starts and ends: one that fades where it is does not move, and a point grows from nothing or shrinks to it. */
const endsOf = ({ from, to }: Pair): [Mark, Mark] => {
	let [start, end] = [from, to];
	if (to.stay && !to.opacity) end = { ...from, opacity: 0 };
	if (from.stay && !from.opacity) start = { ...to, opacity: 0 };
	if (start.kind === "text" && end.kind === "text") [start, end] = anchoredEnds(start, end);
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

/** A halo that comes fades in over the first part of the time, one that goes over the last, as with the JavaScript driver. */
const haloFade = ({ from, to }: Pair, duration: number, delay: number): string => {
	const coming = to.kind === "text" && from.kind === "text" && (to.halo ?? 0) > (from.halo ?? 0);
	return coming ? `${duration * HALO_IN}ms linear ${delay}ms` : `${duration * FRAME_FADE}ms linear ${delay + duration * (1 - FRAME_FADE)}ms`;
};

/** How a mark of `pair` moves; a resize moves nothing and only fades. */
const motionOf = (pair: Pair, timing: Timing): Motion => {
	const duration = timing.duration * pair.length;
	const delay = pair.delay * timing.duration;
	const curve = pair.ease ?? timing.ease ?? EASE_OUT;
	const ease = `${duration}ms ${curve} ${delay}ms`;
	if (timing.keepClock) return { transition: `opacity ${ease}, visibility ${ease}`, duration: 0, delay: 0 };
	if (pair.to.kind !== "text") return { transition: `all ${ease}`, duration, delay, curve };
	const fade = textFade(pair.from, pair.to, duration, delay, curve);
	return { transition: `transform ${ease}, clip-path ${ease}, opacity ${fade}, visibility ${fade}, --tf-halo ${haloFade(pair, duration, delay)}`, duration, delay, curve };
};

export const cssMover = (paint: (scene: Scene, moving: Moving, coming?: ReadonlySet<string>) => void, flush: () => void): Mover => {
	let goal: Scene | null = null;
	let timer = 0;

	// What was written last: during a move its ends, such as a point that shrinks to nothing, else the goal.
	let written: Scene | null = null;
	let moving = false;

	// The move that runs: its pairs, its timing and when it began, to know where each mark is now.
	let running: { pairs: Pair[]; target: Scene; timing: Timing; began: number } | null = null;
	const still: Moving = () => ({ transition: "none", duration: 0, delay: 0 });

	// A copy of each mark is written again, also one that is the same, so a transition that runs ends at once.
	const finish = () => {
		clearTimeout(timer);
		moving = false;
		running = null;
		written = goal;
		if (goal) paint({ ...goal, marks: goal.marks.map((mark) => ({ ...mark })) }, still);
	};

	const go = (target: Scene, from: Scene | null = null, timing: Timing | null = null) => {
		clearTimeout(timer);
		// A move that interrupts another starts from where each mark is now, written without a transition: else the browser
		// shortens a transition that goes back, for one size of a part and not the next, and gaps open in a stack.
		const now = moving && !from && running ? sceneAt(running.pairs, running.target, running.timing, (performance.now() - running.began) / running.timing.duration) : null;
		const start = from ?? now ?? written;
		goal = target;
		running = null;
		written = target;
		moving = false;

		if (!timing || !start) {
			paint(target, still);
			return;
		}

		// Where each mark starts is written at once, then where it goes with its transition; what goes is left out at the end.
		const pairs = pairsOf(start, target);
		const ends = pairs.map((pair): [Mark, Mark] => endsOf(pair));

		const byKey = new Map(pairs.map((pair): [string, Pair] => [pair.to.key, pair]));
		const coming = new Set(ends.flatMap(([, last]) => (last.opacity ? [last.key] : [])));
		paint({ ...target, marks: ends.map(([first]) => first) }, still, coming);
		flush();
		written = { ...target, marks: ends.map(([, last]) => last) };
		paint(written, (mark) => motionOf(byKey.get(mark.key) as Pair, timing));
		moving = true;
		running = { pairs, target, timing, began: performance.now() };

		const last = pairs.reduce((latest, { delay, length }) => Math.max(latest, delay + length), 1);

		timer = window.setTimeout(() => {
			moving = false;
			running = null;
			written = target;
			paint(target, still);
		}, last * timing.duration);
	};

	return { go, finish, shown: () => goal };
};
