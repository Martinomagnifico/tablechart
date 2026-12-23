// `data-chart-animate="sweep"` on a donut or pie: one motion round the ring at one speed, as long as the slices would take one after
// the other, as published. Each number and leader comes once its slice has arrived; the total in the middle halfway.
import { sweepTiming } from "../shared/timing";
import type { Arc, Mark, Scene, Timing } from "../scene";
import { type Settings, staggeredTime } from "../timing";

const TURN = 2 * Math.PI;

// How long a number takes to fade in, as a share of the element time.
const FADE = 0.5;

const seriesOf = (mark: Mark): number => Number(mark.key.split("|")[1]);

export const ringSweep = (scene: Scene, settings: Settings): [Scene, Timing] => {
	const slices = scene.marks.filter((mark) => mark.kind === "arc" && mark.key.startsWith("slice|"));
	const { duration, stagger } = staggeredTime(settings, slices.length);
	const total = duration + stagger * Math.max(slices.length - 1, 0);

	// Each slice has its piece of the sweep, in shares of the part of the ring that the slices fill; the last one slows to a stop.
	const arcs = slices.filter((mark): mark is Arc => mark.kind === "arc");
	const from = arcs.length ? Math.min(...arcs.map((mark) => mark.start)) : 0;
	// Up to the last slice above a track; else the whole ring, which starts at minus half of it when it is a part of a circle.
	const tracked = scene.marks.some((mark) => mark.key.startsWith("track|"));
	const filled = (tracked ? Math.max(...arcs.map((mark) => mark.start + mark.span)) - from : from < 0 ? -2 * from : TURN) || TURN;
	const pieces = new Map(arcs.map((mark) => [seriesOf(mark), sweepTiming((mark.start - from) / filled, mark.span / filled)] as const));
	const fade = (settings.element * FADE) / total;

	const marks = scene.marks.map((mark): Mark => {
		if (mark.key.startsWith("track|")) return mark;
		const piece = pieces.get(seriesOf(mark));
		if (mark.kind === "arc" && piece) return { ...mark, delay: piece.start, length: Math.max(piece.span, 1e-6), ease: piece.easing };
		if (mark.key === "total|0") return { ...mark, delay: 0.5, length: fade };
		return piece ? { ...mark, delay: piece.start + piece.span, length: fade } : mark;
	});

	return [trackLast({ ...scene, marks }), { duration: total, ease: "linear" }];
};

/** On a build, the track stays a whole ring under the slices as they come, and becomes the rest of the ring once they are there. */
export const trackLast = (scene: Scene): Scene => {
	if (!scene.marks.some((mark) => mark.key.startsWith("track|"))) return scene;
	const end = scene.marks.reduce((last, mark) => (mark.key.startsWith("track|") ? last : Math.max(last, (mark.delay ?? 0) + (mark.length ?? 1))), 1);
	return { ...scene, marks: scene.marks.map((mark) => (mark.key.startsWith("track|") ? { ...mark, delay: end, length: 0.001, ease: "linear" } : mark)) };
};
