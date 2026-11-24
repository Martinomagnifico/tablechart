import { LIBRARY_NAME, POINT_CLASS, REFERENCE_CLASS, VIEWBOX_WIDTH } from "../config";
import { avoidCollisions, type Box } from "../layout/collision";
import { numberIn } from "../shared/format";
import { sizeOf } from "../layout/measure";
import { timing } from "../shared/timing";
import { placeAt, svgEl } from "../draw/svg";
import type { AnnotationType, Geometry } from "../types";
import { checkAgainst, createBadge } from "./badge";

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

/**
 * A line at a value: `data-value` on the value axis, or `data-name` among names that are numbers, such as a count per number of sources.
 * `mean` and `median` are worked out from the table; among the names, each name counts as often as its value says.
 */
export const reference: AnnotationType = {
	create(spec, plot) {
		if (!spec.textContent?.trim()) return null;
		const badge = createBadge(spec, plot);
		badge.dataset.kind = "reference";
		return badge;
	},

	draw(spec: HTMLElement, badge: HTMLElement | null, geo: Geometry) {
		const { rows, cx, y, x, height, unit, svg, after } = geo;
		const shown = rows.filter((row) => !row.isTotal && !row.missing);
		const byName = spec.hasAttribute("data-name");
		const asked = (spec.getAttribute(byName ? "data-name" : "data-value") ?? "").trim();

		// Along the value axis: up a bar chart, across the others.
		let across: boolean;
		let at: number | null;
		let value: number | null;

		if (byName) {
			const names = shown.map((row) => numberIn(row.label));

			if (geo.categories[0]?.parentElement?.dataset.place === "beside" || names.some(Number.isNaN)) {
				console.warn(`[${LIBRARY_NAME}] A reference line among the names needs names that are numbers, under columns or points.`);
				return;
			}

			const level = valueOf(asked, names, shown.map((row) => row.value));

			// Between the two names around it, as if the names were a scale.
			const index = level === null ? -1 : names.findIndex((name, index) => name <= level && level <= (names[index + 1] ?? name));
			const [here, next] = [shown[index], shown[index + 1] ?? shown[index]].map((row) => cx(rows.indexOf(row)));
			const below = names[index];
			const above = names[index + 1];
			const between = level !== null && index >= 0 && above !== undefined && above !== below;
			const share = between ? (level - below) / (above - below) : 0;
			value = level;
			at = index < 0 ? null : here + share * (next - here);
			across = false;
		} else {
			// `data-axis="y"` on a scatter chart: a line across, at a value of the axis up. The mean and the median are of that column.
			const up = Boolean(geo.frame) && spec.getAttribute("data-axis") === "y";
			const column = geo.frame ? (geo.series.flatMap((one, seriesIndex) => (one.group ? [] : [seriesIndex]))[up ? 1 : 0] ?? 0) : 0;
			value = valueOf(asked, shown.map((row) => row.cells[column]?.value ?? row.value), shown.map(() => 1));
			across = up || !x;
			at = value === null ? null : x && !up ? x(value) : y(value);
		}

		if (at === null || value === null) {
			console.warn(`[${LIBRARY_NAME}] A reference line needs a number, "mean" or "median", not "${asked}".`);
			return;
		}

		// Inside the axes on a chart that has them; else from the left edge to the last band, or from the top to the baseline.
		const [left, top, right, foot] = geo.frame
			? [geo.frame[0], geo.frame[1], geo.frame[0] + geo.frame[2], geo.frame[1] + geo.frame[3]]
			: [0, geo.lead, rows.length > 0 ? cx(rows.length - 1) + cx(0) : VIEWBOX_WIDTH, x ? height : y(0)];

		// Under the points and markers, so a small marker on the line stays visible; over bars and lines.
		svg.insertBefore(
			svgEl("line", {
				class: REFERENCE_CLASS,
				"data-note": geo.note,
				...(spec.getAttribute("data-line") === "dotted" && { "data-line": "dotted" }),
				...(across ? { x1: left, x2: right, y1: at, y2: at } : { x1: at, x2: at, y1: top, y2: foot }),
				style: timing("--after", after),
			}),
			svg.querySelector(`:scope > .${POINT_CLASS}`)
		);

		// On the line near its end, where the line is cut out under it; else beside the line, or a line lower, clear of other labels.
		if (badge) {
			const badgeWidth = sizeOf(badge).width * unit;
			const badgeHeight = sizeOf(badge).height * unit;
			const gap = 4 * unit;

			// On a bar chart, first above the line, in the room the layout keeps above the first bar.
			const overBars: Box[] = !across && geo.lead ? [[at - badgeWidth / 2, geo.lead - badgeHeight - gap, badgeWidth, badgeHeight]] : [];
			const candidates: Box[] = across
				? [[right - badgeWidth, at - badgeHeight / 2, badgeWidth, badgeHeight], [right - badgeWidth, at - badgeHeight - gap, badgeWidth, badgeHeight], [right - badgeWidth, at + gap, badgeWidth, badgeHeight]]
				: [...overBars, ...[top, top + badgeHeight, top + 2 * badgeHeight].flatMap((y0): Box[] => [[at - badgeWidth / 2, y0, badgeWidth, badgeHeight], [at + gap, y0, badgeWidth, badgeHeight], [at - gap - badgeWidth, y0, badgeWidth, badgeHeight]])];

			const [pick] = avoidCollisions([candidates], geo.taken, [0, 0, VIEWBOX_WIDTH, height]);
			const box = candidates[pick ?? 0];
			geo.taken.push(box);
			placeAt(badge, box[0] + badgeWidth / 2, box[1] + badgeHeight / 2, VIEWBOX_WIDTH, height);
			badge.style.setProperty("--after", String(after));
			if (asked === "mean" || asked === "median") checkAgainst(badge, value, `the ${asked}`, geo, "");
		}
	},
};
