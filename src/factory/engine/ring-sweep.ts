// `data-chart-animate="sweep"` on a donut or pie: one motion round the ring at one speed, as long as the slices would take one after
// the other, as published. Each number and leader comes once its slice has arrived; the total in the middle halfway.
import { sweepTiming } from "../../js/shared/timing";
import type { Mark, Scene, Timing } from "../scene";
import { type Settings, staggeredTime } from "../timing";

const TURN = 2 * Math.PI;

// How long a number takes to fade in, as a share of the element time.
const FADE = 0.5;

const seriesOf = (mark: Mark): number => Number(mark.key.split("|")[1]);

export const ringSweep = (scene: Scene, settings: Settings): [Scene, Timing] => {
	const slices = scene.marks.filter((mark) => mark.kind === "arc" && mark.key.startsWith("slice|"));
	const { duration, stagger } = staggeredTime(settings, slices.length);
	const total = duration + stagger * Math.max(slices.length - 1, 0);

	// Each slice has its piece of the sweep, in shares of the ring; the last one slows to a stop.
	const pieces = new Map(slices.flatMap((mark) => (mark.kind === "arc" ? [[seriesOf(mark), sweepTiming(mark.start / TURN, mark.span / TURN)] as const] : [])));
	const fade = (settings.element * FADE) / total;

	const marks = scene.marks.map((mark): Mark => {
		const piece = pieces.get(seriesOf(mark));
		if (mark.kind === "arc" && piece) return { ...mark, delay: piece.start, length: Math.max(piece.span, 1e-6), ease: piece.easing };
		if (mark.key === "total|0") return { ...mark, delay: 0.5, length: fade };
		return piece ? { ...mark, delay: piece.start + piece.span, length: fade } : mark;
	});

	return [{ ...scene, marks }, { duration: total, ease: "linear" }];
};
