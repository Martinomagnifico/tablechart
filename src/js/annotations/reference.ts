import { POINT_CLASS, REFERENCE_CLASS, VIEWBOX_WIDTH } from "../config";
import { avoidCollisions, overlaps, type Box } from "../layout/collision";
import { boxOf } from "../layout/labels";
import { measureAll, sizeOf } from "../layout/measure";
import { writeNumber } from "../shared/numbers";
import { timing } from "../shared/timing";
import { placeAt, svgEl } from "../draw/svg";
import type { AnnotationType, Geometry, Row } from "../types";
import { checkAgainst, createBadge, fillLabel } from "./badge";
import { meetingOf, referencePlace } from "./reference-place";

// A value as the chart writes its values: its decimals, the locale, and the text around the values, such as `%`.
const written = (value: number, like: Row | undefined, geo: Geometry): string => {
	const node = document.createElement("span");
	node.dataset.value = String(value);
	if (like?.prefix) node.dataset.prefix = like.prefix;
	if (like?.suffix) node.dataset.suffix = like.suffix;
	writeNumber(node, geo.decimals ?? 0, geo.config.locale);
	return node.textContent ?? "";
};

/**
 * A line at a value: `data-value` on the value axis, or `data-name` among names that are numbers, such as a count per number of sources.
 * `mean` and `median` are worked out from the table; among the names, each name counts as often as its value says.
 */
// The label of each reference line, so a line that joins another can find the label of that line.
const badges = new WeakMap<Element, HTMLElement>();

export const reference: AnnotationType = {
	create(spec, plot) {
		if (!spec.textContent?.trim()) return null;
		const badge = createBadge(spec, plot);
		badge.dataset.kind = "reference";
		badges.set(spec, badge);
		return badge;
	},

	draw(spec: HTMLElement, badge: HTMLElement | null, geo: Geometry) {
		const { rows, cx, y, x, height, unit, svg, after } = geo;
		const shown = rows.filter((row) => !row.isTotal && !row.missing);
		const asked = (spec.getAttribute(spec.hasAttribute("data-name") ? "data-name" : "data-value") ?? "").trim();
		const place = referencePlace(spec, geo);
		if (!place) return;
		const { value, at, across } = place;

		// Two lines at the same place, such as the mean of all and the mean of what is on, show as one: the first, with one label.
		// The other is there but not shown, so it moves out from that place when the lines part.
		const { joins, met } = meetingOf(spec, place, geo);
		const joined = joins ? badges.get(joins)?.dataset.note : undefined;
		badge?.toggleAttribute("hidden", !!joins);
		if (joined) badge?.setAttribute("data-joins", joined);
		else badge?.removeAttribute("data-joins");

		// Inside the axes on a chart that has them; else from the left edge to the last band, or from the top to the baseline.
		const [left, top, right, foot] = geo.frame
			? [geo.frame[0], geo.frame[1], geo.frame[0] + geo.frame[2], geo.frame[1] + geo.frame[3]]
			: [0, geo.lead, rows.length > 0 ? cx(rows.length - 1) + cx(0) : VIEWBOX_WIDTH, x ? height : y(0)];

		// Under the points and markers, so a small marker on the line stays visible; over bars and lines.
		// Over it, a copy that the layout clips to the bars, so the line is in the background colour over a column.
		const points = svg.querySelector(`:scope > .${POINT_CLASS}`);
		for (const cover of [false, true]) {
			svg.insertBefore(
				svgEl("line", {
					class: REFERENCE_CLASS,
					...(cover && { "data-kind": "cover" }),
					...(joins && { "data-joined": "" }),
					"data-note": geo.note,
					...(spec.getAttribute("data-line") === "dotted" && { "data-line": "dotted" }),
					...(across ? { x1: left, x2: right, y1: at, y2: at } : { x1: at, x2: at, y1: top, y2: foot }),
					style: timing("--after", after),
				}),
				points
			);
		}

		// `{value}` in the label is the value of the line, written as the values of the chart; measured again, as its text changed.
		const filled = badge ? fillLabel(badge, written(value, shown[0], geo), met) : false;
		if (badge) measureAll([badge]);
		if (joins) return;

		// On the line near its end, where the line is cut out under it; else beside the line, or a line lower, clear of other labels.
		if (badge) {
			const badgeWidth = sizeOf(badge).width * unit;
			const badgeHeight = sizeOf(badge).height * unit;
			const gap = 4 * unit;

			// On a bar chart, above the line, in the row the layout keeps above the first bar; `spreadAbove` moves labels that touch apart.
			badge.toggleAttribute("data-above", !across && !!geo.lead);
			if (!across && geo.lead) {
				placeAt(badge, at, geo.lead - badgeHeight / 2, VIEWBOX_WIDTH, height);
				badge.style.setProperty("--after", String(after));
				if ((asked === "mean" || asked === "median") && !filled) checkAgainst(badge, value, `the ${asked}`, geo, "");
				return;
			}

			// Up a chart without axes, such as a column chart, in the top row, centred on the line; `spreadAbove` moves labels that touch apart.
			badge.toggleAttribute("data-top", !across && !geo.frame);
			if (!across && !geo.frame) {
				placeAt(badge, at, top + badgeHeight / 2, VIEWBOX_WIDTH, height);
				geo.taken.push([at - badgeWidth / 2, top, badgeWidth, badgeHeight]);
				badge.style.setProperty("--after", String(after));
				if ((asked === "mean" || asked === "median") && !filled) checkAgainst(badge, value, `the ${asked}`, geo, "");
				return;
			}

			// A horizontal line: at its right end, on it, above or below it; else the same at its left end.
			const candidates: Box[] = across
				? [right - badgeWidth, left].flatMap((x0): Box[] => [[x0, at - badgeHeight / 2, badgeWidth, badgeHeight], [x0, at - badgeHeight - gap, badgeWidth, badgeHeight], [x0, at + gap, badgeWidth, badgeHeight]])
				: [...[top, top + badgeHeight, top + 2 * badgeHeight].flatMap((y0): Box[] => [[at - badgeWidth / 2, y0, badgeWidth, badgeHeight], [at + gap, y0, badgeWidth, badgeHeight], [at - gap - badgeWidth, y0, badgeWidth, badgeHeight]])];

			// Clear of the other labels and of the values on the chart.
			const values = geo.seriesValues.flat().flatMap((label) =>
				!label.style.left || label.dataset.place === "none" || label.hasAttribute("data-left-out") ? [] : [{ label, box: boxOf(label, unit, VIEWBOX_WIDTH, height) }]
			);

			const [pick] = avoidCollisions([candidates], [...geo.taken, ...values.map((one) => one.box)], [0, 0, VIEWBOX_WIDTH, height]);
			// Without room, clear of the other labels at least; the values under it are left out below.
			const [clear] = pick === null ? avoidCollisions([candidates], geo.taken, [0, 0, VIEWBOX_WIDTH, height]) : [pick];
			const box = candidates[pick ?? clear ?? 0];
			geo.taken.push(box);
			placeAt(badge, box[0] + badgeWidth / 2, box[1] + badgeHeight / 2, VIEWBOX_WIDTH, height);
			badge.style.setProperty("--after", String(after));

			// With no room left, a value under the label is left out, as under a note; its tooltip still has it.
			if (pick === null) for (const one of values) if (overlaps(one.box, box)) one.label.setAttribute("data-left-out", "");
			if ((asked === "mean" || asked === "median") && !filled) checkAgainst(badge, value, `the ${asked}`, geo, "");
		}
	},
};

/** The shown labels in one row: `data-above` above the bars of a bar chart, `data-top` at the top of a column chart. */
export const inRow = (annotations: { badge?: Element | null }[], row: "data-above" | "data-top"): HTMLElement[] =>
	annotations.flatMap(({ badge }) => (badge instanceof HTMLElement && badge.offsetWidth && badge.hasAttribute(row) ? [badge] : []));

/**
 * The labels in one row, each centred on its line. Labels that would touch move apart, each only as far as needed,
 * and at most until its edge is just beside its own line; all stay inside the chart.
 */
export const spreadAbove = (badges: HTMLElement[], unit: number, height: number): void => {
	const gap = 6 * unit;
	const beside = 3 * unit;
	const items = badges
		.map((badge) => ({ badge, width: sizeOf(badge).width * unit, x: (Number.parseFloat(badge.style.left) / 100) * VIEWBOX_WIDTH }))
		.sort((first, second) => first.x - second.x)
		.map((item) => ({ ...item, at: item.x, reach: item.width / 2 + beside }));

	// A few passes, as a push between two labels can make one touch the next.
	for (let pass = 0; pass < items.length * 2; pass++) {
		let moved = false;

		for (let index = 1; index < items.length; index++) {
			const left = items[index - 1];
			const right = items[index];
			const overlap = left.at + left.width / 2 + gap - (right.at - right.width / 2);
			if (overlap <= 0.01) continue;

			// Half each, or more for one if the other is already beside its line.
			const leftRoom = left.at - (left.x - left.reach);
			const rightRoom = right.x + right.reach - right.at;
			const leftShare = Math.min(leftRoom, Math.max(overlap / 2, overlap - rightRoom));
			left.at -= leftShare;
			right.at += overlap - leftShare;
			moved = true;
		}

		if (!moved) break;
	}

	// Kept inside the chart: a label past an edge pushes the ones beside it along.
	for (const [index, item] of items.entries()) item.at = Math.max(item.at, item.width / 2, index ? items[index - 1].at + items[index - 1].width / 2 + gap + item.width / 2 : 0);
	for (let index = items.length - 1; index >= 0; index--) {
		const item = items[index];
		item.at = Math.min(item.at, VIEWBOX_WIDTH - item.width / 2, index < items.length - 1 ? items[index + 1].at - items[index + 1].width / 2 - gap - item.width / 2 : Number.POSITIVE_INFINITY);
	}

	for (const { badge, at } of items) placeAt(badge, at, (Number.parseFloat(badge.style.top) / 100) * height, VIEWBOX_WIDTH, height);
};
