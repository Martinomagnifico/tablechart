// The CSS driver: each mark gets a transition to where it goes, and the browser moves it. The same rules as the JavaScript driver.
// The transitions are in factory.css; a move writes its time and ease on the plot, and on a mark only what it has of its own.
import type { Motion, Moving, writeRunning } from "../render/draw";
import type { Mark, Scene, Text, Timing } from "../scene";
import { haloEarly, overEnds } from "./blend";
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
	if (start.kind === "text" && end.kind === "text") {
		[start, end] = overEnds(...anchoredEnds(start, end));
		if (!end.opacity) end = { ...end, text: start.text };
	}
	if (start.kind === "point" && !start.opacity) start = { ...start, size: 0 };
	if (end.kind === "point" && !end.opacity) end = { ...end, size: 0 };
	return [start, end];
};

/** The ease of a move: its own, or the ease of a toggle. */
const easeOf = (timing: Timing): string => timing.ease ?? EASE_OUT;

/** How a text fades, if not with its move: at the build a value comes once its mark has nearly settled; names of the frame cross-fade. */
const fadeOf = ({ from, to }: Pair): Motion["fade"] => {
	const coming = to.opacity > from.opacity;
	if (to.frame) return coming ? "in" : "out";
	return coming && from.kind === "text" && from.late ? "late" : undefined;
};

/** How a mark of `pair` moves: its own delay, time and ease, as shares of the move, and how a text and its halo fade. */
const motionOf = (pair: Pair, timing: Timing, elapsed: number): Motion => {
	const own = {
		...(pair.delay ? { "--_delay": String(Math.round(pair.delay * 1000) / 1000) } : {}),
		...(pair.length !== 1 ? { "--_length": String(Math.round(pair.length * 1000) / 1000) } : {}),
		...(pair.ease ? { "--_ease": pair.ease } : {}),
	};
	if (timing.keepClock) return { own, duration: 0, delay: 0 };

	const [duration, delay, curve] = [timing.duration * pair.length, pair.delay * timing.duration - elapsed, pair.ease ?? easeOf(timing)];
	const text = pair.from.kind === "text" && pair.to.kind === "text";
	return { own, fade: text ? fadeOf(pair) : undefined, earlyHalo: text ? haloEarly(pair.from as Text, pair.to as Text) : 0, duration, delay, curve };
};


/** The move that runs, on the plot, for factory.css: its time and ease, and whether it only fades; null at rest. */
export type Running = Parameters<typeof writeRunning>[1];

export const cssMover = (paint: (scene: Scene, moving: Moving, coming?: ReadonlySet<string>) => void, flush: () => void, run: (move: Running) => void): Mover => {
	let goal: Scene | null = null;
	let timer = 0;

	// What was written last: during a move its ends, such as a point that shrinks to nothing, else the goal.
	let written: Scene | null = null;
	let moving = false;

	// The move that runs: its pairs, its timing and when it began, to know where each mark is now.
	let running: { pairs: Pair[]; target: Scene; timing: Timing; began: number } | null = null;
	const still: Moving = () => ({ duration: 0, delay: 0 });

	// Without a move on the plot, a transition that runs ends at once; a copy of each mark is written again, also one that is the
	// same, so every element loses what it had of its own move.
	const finish = () => {
		clearTimeout(timer);
		moving = false;
		running = null;
		written = goal;
		run(null);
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

		run(null);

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
		const began = timing.since ?? performance.now();
		const elapsed = performance.now() - began;
		run({ duration: timing.duration, ease: easeOf(timing), fades: !!timing.keepClock, elapsed });
		written = { ...target, marks: ends.map(([, last]) => last) };
		paint(written, (mark) => motionOf(byKey.get(mark.key) as Pair, timing, elapsed));
		moving = true;
		running = { pairs, target, timing, began };

		const last = pairs.reduce((latest, { delay, length }) => Math.max(latest, delay + length), 1);

		timer = window.setTimeout(finish, last * timing.duration - elapsed);
	};

	return { go, finish, shown: () => goal };
};
