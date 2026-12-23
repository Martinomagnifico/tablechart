// A move at a moment: every mark between where it starts and where it goes.
import type { Scene, Timing } from "../scene";
import { blend } from "./blend";
import { easingOf } from "./ease";
import type { Pair } from "./pairs";

export const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);

/** How far each row of a line is at `time`, if each row has its own start and length. */
const rowsAt = (times: [number, number][], time: number, ease: (time: number) => number): number[] =>
	times.map(([delay, length]) => ease(clamp((time - delay) / Math.max(length, 1e-6))));

/** How far each mark of `pairs` is after `elapsed`, a share of the time of the move. */
export const sceneAt = (pairs: Pair[], target: Scene, timing: Timing, elapsed: number): Scene => {
	const eased = timing.ease ? easingOf(timing.ease) : easeOut;

	return {
		...target,
		marks: pairs.map(({ from, to, still, delay, length, ease: own }) => {
			if (still) return to;
			const time = clamp((elapsed - delay) / length);
			const ease = own ? easingOf(own) : eased;
			return blend(from, to, ease(time), time, to.kind === "run" && to.rowTimes ? rowsAt(to.rowTimes, time, ease) : undefined);
		}),
	};
};
