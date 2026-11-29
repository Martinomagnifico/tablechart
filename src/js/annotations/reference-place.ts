// Where a reference line goes: its value, and its place along the value axis or among the names.
import { LIBRARY_NAME } from "../config";
import { numberIn } from "../shared/format";
import type { Geometry, Row } from "../types";

/** A reference line: its value, where it crosses the axis, and whether it goes across the chart. */
export interface ReferencePlace {
	value: number;
	at: number;
	across: boolean;
}

/** The mean or the median of `numbers`, each counted `weights` times, or the number the author wrote. */
const valueOf = (asked: string, numbers: number[], weights: number[]): number | null => {
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	if (asked === "mean") return total ? numbers.reduce((sum, value, number) => sum + value * weights[number], 0) / total : null;

	if (asked === "median") {
		const sorted = numbers.map((value, index) => [value, weights[index]]).sort((first, second) => first[0] - second[0]);
		let reached = 0;

		for (const [index, [value, weight]] of sorted.entries()) {
			reached += weight;

			// Exactly half way: between this number and the next.
			if (Math.abs(reached - total / 2) < 1e-9 && sorted[index + 1]) return (value + sorted[index + 1][0]) / 2;
			if (reached > total / 2) return value;
		}

		return null;
	}

	const value = Number.parseFloat(asked);
	return Number.isFinite(value) ? value : null;
};

// Among names that are numbers: between the two names around the value, as if the names were a scale.
const amongNames = (asked: string, shown: Row[], geo: Geometry, quiet: boolean): ReferencePlace | null => {
	const names = shown.map((row) => numberIn(row.label));

	if (geo.categories[0]?.parentElement?.dataset.place === "beside" || names.some(Number.isNaN)) {
		if (!quiet) console.warn(`[${LIBRARY_NAME}] A reference line among the names needs names that are numbers, under columns or points.`);
		return null;
	}

	const level = valueOf(asked, names, shown.map((row) => row.value));
	const index = level === null ? -1 : names.findIndex((name, index) => name <= level && level <= (names[index + 1] ?? name));
	if (level === null || index < 0) {
		if (!quiet) console.warn(`[${LIBRARY_NAME}] A reference line needs a number, "mean" or "median", not "${asked}".`);
		return null;
	}

	const [here, next] = [shown[index], shown[index + 1] ?? shown[index]].map((row) => geo.cx(geo.rows.indexOf(row)));
	const below = names[index];
	const above = names[index + 1];
	const share = above !== undefined && above !== below ? (level - below) / (above - below) : 0;
	return { value: level, at: here + share * (next - here), across: false };
};

/** The series a reference line counts: the one in `data-series` (from 1), or else the first that is on; on a stacked chart, the totals. */
const seriesOf = (spec: Element, geo: Geometry): number => {
	if (geo.stacked) return 0;
	const asked = Number(spec.getAttribute("data-series"));
	if (asked >= 1 && asked <= geo.series.length) return asked - 1;
	const first = geo.series.findIndex((one) => !one.off && !one.group);
	return Math.max(first, 0);
};

/** Where the line of `spec` goes; null, with a warning unless `quiet`, if it has no number. */
export const referencePlace = (spec: Element, geo: Geometry, quiet = false): ReferencePlace | null => {
	const shown = geo.rows.filter((row) => !row.isTotal && !row.missing);
	const byName = spec.hasAttribute("data-name");
	const asked = (spec.getAttribute(byName ? "data-name" : "data-value") ?? "").trim();
	let place: ReferencePlace | null;

	if (byName) place = amongNames(asked, shown, geo, quiet);
	else {
		// `data-axis="y"` on a scatter chart: a line across, at a value of the axis up. The mean and the median are of that column.
		const up = Boolean(geo.frame) && spec.getAttribute("data-axis") === "y";
		const column = geo.frame ? (geo.series.flatMap((one, seriesIndex) => (one.group ? [] : [seriesIndex]))[up ? 1 : 0] ?? 0) : seriesOf(spec, geo);
		const counted = geo.stacked ? shown : shown.filter((row) => !row.cells[column]?.missing);
		const value = valueOf(asked, counted.map((row) => row.cells[column]?.value ?? row.value), counted.map(() => 1));
		place = value === null ? null : { value, at: geo.x && !up ? geo.x(value) : geo.y(value), across: up || !geo.x };
	}

	if (!byName && !place && !quiet) console.warn(`[${LIBRARY_NAME}] A reference line needs a number, "mean" or "median", not "${asked}".`);
	return place;
};

/**
 * Another reference line on the same series at the same place. `joins` is the first one before it in the figure, which this one
 * joins, so it is not shown; `met` is true if any is there, so the label leaves out its text in brackets.
 */
export const meetingOf = (spec: Element, place: ReferencePlace, geo: Geometry): { joins: Element | undefined; met: boolean } => {
	const series = spec.getAttribute("data-series");
	const all = Array.from(spec.parentElement?.querySelectorAll('[data-annotation="reference"]') ?? []);
	const others = all.filter((other) => other.getAttribute("data-series") === series);
	const index = others.indexOf(spec);

	const meets = (other: Element): boolean => {
		const there = other !== spec && referencePlace(other, geo, true);
		return !!there && there.across === place.across && Math.abs(there.at - place.at) < 0.5 * geo.unit;
	};

	const joins = others.slice(0, index).find(meets);
	return { joins, met: !!joins || others.slice(index + 1).some(meets) };
};

/**
 * The set values of reference lines along the value scale, such as a target of 90; not a mean or median, which are among the values.
 * The scale reaches them, so their lines stay in the chart, also when a toggle leaves only lower values.
 */
export const setValuesOf = (annotations: { spec: Element }[]): number[] =>
	annotations.flatMap(({ spec }) => {
		if (spec.getAttribute("data-annotation") !== "reference" || spec.hasAttribute("data-name") || spec.hasAttribute("data-axis")) return [];
		const value = Number.parseFloat(spec.getAttribute("data-value") ?? "");
		return Number.isFinite(value) ? [value] : [];
	});
