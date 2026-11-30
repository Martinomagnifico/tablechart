// The JavaScript driver: one clock for every mark of a move. What is on the screen is always known, so a new move starts from there.
import type { Scene, Timing } from "../scene";
import { blend } from "./blend";
import { pairsOf } from "./pairs";
import { easingOf } from "./ease";

const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);

export interface Mover {
	/** Moves to `target`, from `from` or else from what is on the screen; without `timing` it is there at once. */
	go: (target: Scene, from?: Scene | null, timing?: Timing | null) => void;

	/** Ends a move at once, such as for printing. */
	finish: () => void;

	/** The scene on the screen now. */
	shown: () => Scene | null;
}

// ---------------------------------------------------------------------------------------------------------------------------------

export const mover = (paint: (scene: Scene) => void): Mover => {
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
		began = null;
		if (goal && goal !== shown) show(goal);
	};

	const go = (target: Scene, from: Scene | null = null, timing: Timing | null = null) => {
		cancelAnimationFrame(frame);
		goal = target;
		const start = from ?? shown;
		if (!timing?.keepClock) began = null;

		if (!timing || !start) {
			began = null;
			show(target);
			return;
		}

		const pairs = pairsOf(start, target);
		const end = pairs.reduce((latest, { delays, length }) => delays.reduce((most, delay) => Math.max(most, delay + length), latest), 1);

		const eased = timing.ease ? easingOf(timing.ease) : easeOut;

		const at = (elapsed: number): Scene => ({
			...target,
			marks: pairs.map(({ from, to, still, delays, length, ease: own }) => {
				const ease = own ? easingOf(own) : eased;
				if (still) return to;
				if (to.kind !== "run") {
					const time = clamp((elapsed - delays[0]) / length);
					return blend(from, to, ease(time), time);
				}

				// Once per row and frame, as a line or area asks for each row several times.
				const rows = delays.map((delay) => ease(clamp((elapsed - delay) / length)));
				return blend(from, to, (row) => rows[row]);
			}),
		});

		// The clock starts on the first frame, where the moves of the browser start too. At the end, what is gone is left out.
		const step = (now: number) => {
			latest = now;
			began ??= now;
			const elapsed = (now - began) / timing.duration;
			if (elapsed >= end) {
				began = null;
				show(target);
			} else {
				show(at(elapsed));
				frame = requestAnimationFrame(step);
			}
		};

		show(at(began === null ? 0 : (latest - began) / timing.duration));
		frame = requestAnimationFrame(step);
	};

	return { go, finish, shown: () => shown };
};
