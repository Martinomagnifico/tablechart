// The driver: one clock for every mark of a move. What is on the screen is always known, so a new move starts from there.
import type { Scene, Timing } from "../scene";
import { pairsOf } from "./pairs";
import { sceneAt } from "./scene-at";

export interface Mover {
	/** Moves to `target`, from `from` or else from what is on the screen; without `timing` it is there at once. */
	go: (target: Scene, from?: Scene | null, timing?: Timing | null) => void;

	/** Ends a move at once, such as for printing. */
	finish: () => void;

	/** The scene on the screen now, and the one a move goes to. */
	shown: () => Scene | null;
	goal: () => Scene | null;

	/** Whether a move runs. */
	moving: () => boolean;
}

// ---------------------------------------------------------------------------------------------------------------------------------

/** `settled` is called when a move has arrived, such as for a tooltip that waits for its row. */
export const mover = (paint: (scene: Scene) => void, settled?: () => void): Mover => {
	let shown: Scene | null = null;
	let goal: Scene | null = null;
	let frame = 0;

	// When the move that runs now began, or null if none runs, and the time of the last frame.
	let began: number | null = null;
	let latest = 0;

	const show = (scene: Scene) => {
		shown = scene;
		paint(scene);
	};

	const finish = () => {
		cancelAnimationFrame(frame);
		const ran = frame !== 0;
		frame = 0;
		began = null;
		if (goal && goal !== shown) show(goal);
		if (ran) settled?.();
	};

	const go = (target: Scene, from: Scene | null = null, timing: Timing | null = null) => {
		cancelAnimationFrame(frame);
		frame = 0;
		goal = target;
		const start = from ?? shown;
		if (!timing?.keepClock) began = timing?.since ?? null;

		if (!timing || !start) {
			began = null;
			show(target);
			return;
		}

		const pairs = pairsOf(start, target);
		const end = pairs.reduce((latest, { delay, length }) => Math.max(latest, delay + length), 1);

		const at = (elapsed: number): Scene => sceneAt(pairs, target, timing, elapsed);

		// The clock starts on the first frame, where the moves of the browser start too. At the end, what is gone is left out.
		const step = (now: number) => {
			latest = now;
			began ??= now;
			const elapsed = (now - began) / timing.duration;
			if (elapsed >= end) {
				began = null;
				frame = 0;
				show(target);
				settled?.();
			} else {
				show(at(elapsed));
				frame = requestAnimationFrame(step);
			}
		};

		const now = timing.since === undefined ? latest : performance.now();
		show(at(began === null ? 0 : (now - began) / timing.duration));
		frame = requestAnimationFrame(step);
	};

	return { go, finish, shown: () => shown, goal: () => goal, moving: () => frame !== 0 };
};
