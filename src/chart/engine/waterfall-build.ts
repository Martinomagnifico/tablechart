// The build of a waterfall, as published: column by column, each starting as the one before it is nearly done, or with
// `data-chart-animate="sweep"` one motion at one speed. A connector is drawn from its column as the next column starts.
import { STOP } from "../shared/timing";
import type { Mark, Scene, Timing } from "../scene";
import type { Settings } from "../timing";
import { cutInBuild } from "./cut-build";

// The stagger of a waterfall is this many times that of other charts, if `--tablechart-animation-waterfall-factor` is not set.
const FACTOR = 2.4;

// In a sweep, a column takes this share of the element time.
const SWEEP_COLUMN = 0.6;

// A connector takes this share of the time of a column; a number comes when its column is this far.
const LINK = 1 / 3;
const LAG = 0.5;

/** Where each row starts and how long its column takes, in shares of the whole build, and that build in milliseconds. */
const partsOf = (rows: number, settings: Settings, sweep: boolean): { start: (row: number) => number; span: number; total: number } => {
	if (sweep) {
		const fade = Math.min(settings.element, settings.most / 4, 600 / settings.speed);
		const total = Math.min(SWEEP_COLUMN * rows * settings.element, settings.most - fade);
		return { start: (row) => row / rows, span: 1 / rows, total };
	}

	// Above the maximum, the columns get just as much shorter as it takes to fit, so each still starts as the one before it is nearly done.
	const ratio = settings.ratio * (settings.waterfall ?? FACTOR);
	const reach = 1 + Math.max(rows - 1, 0) * ratio;
	const column = Math.min(Math.max(settings.element, settings.least / reach), settings.most / reach);
	const stagger = column * ratio;
	const total = column * reach;
	return { start: (row) => (row * stagger) / total, span: column / total, total };
};

export const waterfallBuild = (scene: Scene, settings: Settings, sweep: boolean): [Scene, Timing] => {
	const rows = scene.marks.reduce((most, mark) => (mark.key.startsWith("bar|") ? Math.max(most, mark.row + 1) : most), 1);
	const { start, span, total } = partsOf(rows, settings, sweep);
	const fade = Math.min(settings.element * 0.5, total) / total;

	const marks = scene.marks.map((mark): Mark => {
		// A column and its borders.
		if (mark.key.startsWith("bar|") || mark.key.startsWith("border|")) {
			const last = mark.row === rows - 1;
			return { ...mark, delay: start(mark.row), length: span, ease: sweep ? (last ? STOP : "linear") : settings.ease };
		}

		const cut = cutInBuild(mark, start(mark.row), span);
		if (cut) return cut;
		if (mark.key.startsWith("connector|")) return { ...mark, delay: start(mark.row), length: span * LINK, ease: "linear" };
		if (mark.key.startsWith("value|")) return { ...mark, delay: start(mark.row) + span * LAG, length: fade };
		if (mark.key.startsWith("name")) return { ...mark, delay: start(mark.row), length: fade };
		return mark;
	});

	return [{ ...scene, marks }, { duration: total, ease: "linear" }];
};
