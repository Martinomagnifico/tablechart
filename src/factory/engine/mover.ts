// The JavaScript driver: one clock for every mark of a move. What is on the screen is always known, so a new move starts from there.
import type { Mark, Scene, Timing } from "../scene";
import { blend, sameMark } from "./blend";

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

interface Pair {
	from: Mark;
	to: Mark;

	/** The same in both scenes: it stays the same object, so it is not written again. */
	still: boolean;

	/** By row for a line or area, else one. */
	delays: number[];
}

/** What moves from where to where: a mark that is new fades in at its place, one that is gone fades out where it is. */
const pairsOf = (start: Scene, target: Scene): Pair[] => {
	const before = new Map(start.marks.map((mark): [string, Mark] => [mark.key, mark]));
	const keys = new Set(target.marks.map((mark) => mark.key));
	const delaysOf = (mark: Mark) => (mark.kind === "run" ? mark.xs.map((_x, row) => mark.rowDelays?.[row] ?? mark.delay ?? 0) : [mark.delay ?? 0]);

	const moves = target.marks.map((to): Pair => {
		const from = before.get(to.key) ?? { ...to, opacity: 0 };
		// A mark that cannot be seen at either end, such as a left-out number, has nothing to show on the way.
		const hidden = !from.opacity && !to.opacity;
		return { from, to, still: hidden || sameMark(from, to), delays: delaysOf(to) };
	});

	// What goes starts at once, whatever its delay was.
	const gone = start.marks
		.filter((mark) => !keys.has(mark.key))
		.map((from): Pair => ({ from, to: { ...from, opacity: 0 }, still: !from.opacity, delays: delaysOf(from).map(() => 0) }));

	return [...moves, ...gone];
};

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
		const end = 1 + pairs.reduce((latest, { delays }) => delays.reduce((most, delay) => Math.max(most, delay), latest), 0);

		const at = (elapsed: number): Scene => ({
			...target,
			marks: pairs.map(({ from, to, still, delays }) => {
				if (still) return to;
				if (to.kind !== "run") {
					const time = clamp(elapsed - delays[0]);
					return blend(from, to, easeOut(time), time);
				}

				// Once per row and frame, as a line or area asks for each row several times.
				const rows = delays.map((delay) => easeOut(clamp(elapsed - delay)));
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
