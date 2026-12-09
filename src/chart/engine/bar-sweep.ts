// The sweep of columns and bars: one edge moves out from zero at one speed, and each column grows while the edge passes it.
import type { Mark, Scene, Timing } from "../scene";
import { type Settings, sweepTime } from "../timing";
import { cutInBuild } from "./cut-build";

// A number fades in over this share of the build, once its column is done.
const NUMBER_FADE = 0.25;

/** How far a column starts and ends from zero, in pixels. */
type Reach = [number, number];

/** The reach of each column, by series and row. */
const reachOf = (scene: Scene): Map<string, Reach> => {
	const reach = new Map<string, Reach>();
	const value = scene.value;
	if (!value) return reach;

	for (const mark of scene.marks) {
		if (mark.kind !== "box" || !mark.key.startsWith("bar|")) continue;
		const [, series, row] = mark.key.split("|").map(Number);
		const zero = value.atOf(series)(Math.max(0, value.low ?? 0));
		const ends = value.across ? [mark.x, mark.x + mark.width] : [mark.y, mark.y + mark.height];
		const [near, far] = ends.map((end) => Math.abs(end - zero)).sort((one, other) => one - other);
		reach.set(`${series}|${row}`, [near, far]);
	}

	return reach;
};

/** The reach of all columns of a row together, such as for the total of a stack. */
const rowReach = (reach: Map<string, Reach>, row: number): Reach | null => {
	const ofRow = [...reach].filter(([key]) => key.endsWith(`|${row}`)).map(([, one]) => one);
	return ofRow.length ? [Math.min(...ofRow.map(([near]) => near)), Math.max(...ofRow.map(([, far]) => far))] : null;
};

// ---------------------------------------------------------------------------------------------------------------------

/** The build of a sweep, or null for a chart without columns or bars. */
export const barSweep = (scene: Scene, settings: Settings, rows: number): [Scene, Timing] | null => {
	const reach = reachOf(scene);
	const furthest = Math.max(0, ...[...reach.values()].map(([, far]) => far));
	if (!furthest) return null;

	const timeOf = ([near, far]: Reach) => ({ delay: near / furthest, length: Math.max((far - near) / furthest, 1e-6) });

	const marks = scene.marks.map((mark): Mark => {
		const [kind, series, row] = mark.key.split("|");
		const own = reach.get(`${series}|${row}`);

		if ((kind === "bar" || kind === "border") && own) return { ...mark, ...timeOf(own), ease: "linear" };
		if (kind === "value" && own) return { ...mark, delay: own[1] / furthest, length: NUMBER_FADE };

		const whole = rowReach(reach, mark.row);
		if (kind === "total" && whole) return { ...mark, delay: whole[1] / furthest, length: NUMBER_FADE };
		if (whole) {
			const { delay, length } = timeOf(whole);
			const cut = cutInBuild(mark, delay, length);
			if (cut) return cut;
		}

		// A line over the columns sweeps in at the same time.
		if (mark.kind === "run") return { ...mark, length: 1, ease: "linear" };
		return mark;
	});

	return [{ ...scene, marks }, { duration: sweepTime(settings, rows).duration, ease: "linear" }];
};
