// A move at a moment: every mark between where it starts and where it goes, for either driver.
import type { Scene, Timing } from "../scene";
import { blend } from "./blend";
import { easingOf } from "./ease";
import type { Pair } from "./pairs";

export const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);

/** How far each mark of `pairs` is after `elapsed`, a share of the time of the move. */
export const sceneAt = (pairs: Pair[], target: Scene, timing: Timing, elapsed: number): Scene => {
	const eased = timing.ease ? easingOf(timing.ease) : easeOut;

	return {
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
	};
};
