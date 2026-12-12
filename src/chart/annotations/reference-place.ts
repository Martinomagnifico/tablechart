// Where a reference line goes: its value, and its place along the value axis or among the names.
import type { Ask, Data } from "../data";
import type { Scene } from "../scene";
import { numberIn } from "../shared/format";
import { averageOf, countedOf, referenceValue, seriesOf } from "./reference-value";
import type { ReferenceSpec } from "./specs";

export interface ReferencePlace {
	value: number;
	at: number;

	/** The line goes up the chart, as on a bar chart or among the names; else across it. */
	upright: boolean;

	/** The series whose numbers it counts, for how its value is written. */
	series: number;
}

// Among names that are numbers: between the two names around the value, as if the names were a scale. Each name counts as often as its value says.
const amongNames = (spec: ReferenceSpec, scene: Scene, data: Data, ask: Ask): ReferencePlace | null => {
	const names = data.names.map(numberIn);
	if (scene.value?.across || names.some(Number.isNaN)) return null;

	const weights = countedOf(spec, data, ask).map((value) => value ?? 0);
	const asked = Number.parseFloat(spec.asked);
	const level = spec.asked === "mean" || spec.asked === "median" ? averageOf(spec.asked, names, weights) : Number.isFinite(asked) ? asked : null;
	const index = level === null ? -1 : names.findIndex((name, row) => name <= level && level <= (names[row + 1] ?? name));
	if (level === null || index < 0) return null;

	const xOf = (row: number) => {
		const name = scene.marks.find((mark) => mark.key === `name|${row}`);
		return name?.kind === "text" ? name.x : 0;
	};

	const [below, above] = [names[index], names[index + 1] ?? names[index]];
	const share = above !== below ? (level - below) / (above - below) : 0;
	const [here, next] = [xOf(index), xOf(Math.min(index + 1, names.length - 1))];
	return { value: level, at: here + share * (next - here), upright: true, series: seriesOf(spec, data, ask) };
};

/** Where the line of `spec` goes, or null if it asks for something that is not there. */
export const referencePlace = (spec: ReferenceSpec, scene: Scene, data: Data, ask: Ask): ReferencePlace | null => {
	if (!scene.value) return null;
	if (spec.byName) return amongNames(spec, scene, data, ask);

	const value = referenceValue(spec, data, ask);
	const series = seriesOf(spec, data, ask);
	if (value === null) return null;
	if (data.points && scene.value.atY) {
		return { value, at: spec.yAxis ? scene.value.atY(value) : scene.value.atOf(series)(value), upright: !spec.yAxis, series };
	}
	return { value, at: scene.value.atOf(series)(value), upright: scene.value.across, series };
};
