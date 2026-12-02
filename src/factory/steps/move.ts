// The move of a step forward, with its time: columns and bars one after the other, as in the build; lines grow to their new points.
import type { Data } from "../data";
import { type Arriving, stepBars, stepLines } from "../engine/step-move";
import type { Scene, Timing } from "../scene";
import { risingTime, type Settings, staggeredTime, sweepTime } from "../timing";

export const stepForward = (target: Scene, arriving: Arriving, data: Data, staggered: boolean, grows: boolean, settings: Settings): [Scene, Timing] => {
	const rows = data.names.map((_name, row) => row);
	const seriesList = data.series.map((_one, series) => series);

	if (staggered) {
		const slots = seriesList.flatMap((series) => rows.map((row) => arriving(series, row) ?? -1));
		const time = staggeredTime(settings, Math.max(0, ...slots) + 1);
		return [stepBars(target, arriving, seriesList.length, time.stagger / time.duration), { duration: time.duration, ease: settings.ease }];
	}

	// Lines and areas that grow rise as a whole, as at the build.
	if (grows) return [target, { duration: risingTime(settings).duration, ease: settings.ease }];

	// A line takes a stagger for each of its rows that arrives.
	const most = Math.max(1, ...seriesList.map((series) => rows.filter((row) => arriving(series, row) !== null).length));
	const time = sweepTime(settings, most);
	return [stepLines(target, arriving, rows.length, time.stagger / time.duration, time.fade / time.duration), { duration: time.duration, ease: settings.ease }];
};
