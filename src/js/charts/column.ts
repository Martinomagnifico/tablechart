import { sizeOf } from "../layout/measure";
import { BAR_CLASS, RULE_CLASS, VIEWBOX_WIDTH } from "../config";
import { timing } from "../shared/timing";
import { endOf, gapAfter, groupLayout, inkOf, seriesMark, stackMarks, stackOf, stackReach } from "../shared/stacks";
import { END_GAP, fitTogether, GROUP_FIT_MIN, tallEnough, tooWide } from "../layout/labels";
import { placeAt, svgEl, withRow } from "../draw/svg";
import type { ChartType, Geometry, Row, Segment } from "../types";

const segments = (rows: Row[]): Segment[] =>
	rows.map((row) => ({ ...row, from: 0, to: row.value, kind: "bar" as const }));

export const column: ChartType = {
	segments,
	series: true,
	lines: true,
	twoAxes: true,
	groups: true,
	legend: "box",
	stackable: true,
	totals: true,

	breakable: true,

	headroom: ({ labelHeight, badgeHeight, hasAnnotations, unit }) =>
		labelHeight + 4 * unit + (hasAnnotations ? badgeHeight * 1.6 : 0),

	draw(geo: Geometry) {
		const { segments: segs, cx, y, barWidth, height, unit, svg, values, labels, insideAlign } = geo;
		const baseline = y(0);

		if (geo.stacked) {
			const stackGap = geo.length("--tablechart-stack-gap", "1px") ?? unit;

			geo.rows.forEach((row, rowIndex) => {
				const reach = stackReach(row, geo.series.length);
				const across = reach.bottom < 0;
				const fromTop = baseline - y(reach.top);
				const zero = across ? fromTop / Math.max(y(reach.bottom) - y(reach.top), 1e-9) : undefined;
				const piece = stackMarks(geo, row, rowIndex, {}, across ? `center ${fromTop}px` : "", zero);
				const x = cx(rowIndex) - barWidth / 2;
				const pieces = stackOf(row, geo.series.length);

				pieces.forEach(({ from, to, cell }, seriesIndex) => {
					const label = geo.seriesValues[seriesIndex][rowIndex];
					label.dataset.place = "none";
					if (cell.missing || to === from) return;
					const top = Math.min(y(to), y(from));
					const bottom = Math.max(y(to), y(from));

					// A gap in the background colour before the next piece, at the far end; the end at zero stays on the baseline.
					const gap = gapAfter(pieces, seriesIndex) ? Math.min(stackGap, (bottom - top) / 2) : 0;
					const [shownTop, shownBottom] = y(to) < y(from) ? [top + gap, bottom] : [top, bottom - gap];
					piece(seriesIndex, { x, y: shownTop, width: barWidth, height: Math.max(shownBottom - shownTop, 1), ...(to < from && { "data-grow": "down" }), ...(!gapAfter(pieces, seriesIndex) && endOf(geo, to < from ? "bottom" : "top")) });

					// A number too big for its piece is left out until its row is pointed at.
					if (geo.partsShown?.[rowIndex] === false) return;
					label.dataset.place = "inside";

					label.toggleAttribute(
						"data-left-out",
						!tallEnough(label, bottom - top, unit) || sizeOf(label).width * unit > barWidth - 4 * unit
					);

					inkOf(label, geo, seriesIndex);
					placeAt(label, cx(rowIndex), (top + bottom) / 2, VIEWBOX_WIDTH, height);
				});

				// The total goes above the stack, or under it if the whole stack is below zero.
				const total = geo.totals[rowIndex];

				if (total) {
					const under = reach.top === 0 && reach.bottom < 0;
					total.dataset.place = under ? "below" : "outside";
					placeAt(total, cx(rowIndex), under ? y(reach.bottom) + 4 * unit : y(reach.top) - 4 * unit, VIEWBOX_WIDTH, height);
				}
			});

			svg.appendChild(
				svgEl("line", { class: RULE_CLASS, x1: 0, x2: VIEWBOX_WIDTH, y1: baseline, y2: baseline })
			);

			return;
		}

		if (geo.own.length > 1) {
			const band = cx(1) - cx(0) || cx(0) * 2;
			const layout = groupLayout(band, geo.own.length, geo.barMax);

			// All numbers shrink together to fit above their bars, or all are left out.
			const shown = geo.own.flatMap((seriesIndex) => geo.seriesValues[seriesIndex]).filter((label) => label.dataset.missing === undefined);
			const fit = fitTogether(geo.plot, shown, (label) => ({ size: sizeOf(label).width * unit, room: layout.size + layout.gap * 0.5 }), "--_fit", GROUP_FIT_MIN);

			// As on a single column: if any number is wider than its column, every number goes above.
			const inGroup = labels === "inside" && !tooWide(shown, layout.size, unit);
			const digits = shown[0] ? sizeOf(shown[0]).height * unit * 0.56 : 0;
			const side = Math.min(...shown.map((label) => (layout.size - sizeOf(label).width * unit) / 2));

			geo.rows.forEach((row, rowIndex) => {
				geo.own.forEach((seriesIndex, index) => {
					const cell = row.cells[seriesIndex] ?? row.cells[0];
					const label = geo.seriesValues[seriesIndex][rowIndex];
					const x = cx(rowIndex) + layout.offset(index);

					if (cell.missing) {
						label.dataset.place = "none";
						return;
					}

					// With two value axes, each column has the scale of its own series; both have zero at the baseline.
					const end = (geo.yOf?.(seriesIndex) ?? y)(cell.value);
					const below = cell.value < 0;

					// A value of zero has no column. A very small one is at least one unit, on its own side of the baseline.
					const tall = Math.max(Math.abs(baseline - end), 1);

					if (cell.value !== 0)
						svg.appendChild(
							svgEl("rect", {
								class: withRow(BAR_CLASS, row),
								"data-kind": "bar",
								"data-row": rowIndex + 1,
								...(below && { "data-grow": "down" }),
								x,
								y: below ? baseline : baseline - tall,
								width: layout.size,
								height: tall,
								...endOf(geo, below ? "bottom" : "top"),
								...seriesMark(geo, row, seriesIndex),
							})
						);

					const inside = inGroup && tallEnough(label, Math.abs(baseline - end), unit);
					const toward = below ? -1 : 1;
					const pad = Math.min(Math.max(side, digits * END_GAP), (Math.abs(baseline - end) - digits) / 2);

					const along =
						insideAlign === "center"
							? (end + baseline) / 2
							: insideAlign === "start"
								? baseline - toward * (pad + digits / 2)
								: end + toward * (pad + digits / 2);

					label.dataset.place = inside ? "inside" : below ? "below" : "outside";
					label.toggleAttribute("data-left-out", !fit);
					if (inside) inkOf(label, geo, seriesIndex);
					placeAt(label, x + layout.size / 2, inside ? along : below ? end + 4 * unit : end - 4 * unit, VIEWBOX_WIDTH, height);
				});
			});

			svg.appendChild(
				svgEl("line", { class: RULE_CLASS, x1: 0, x2: VIEWBOX_WIDTH, y1: baseline, y2: baseline })
			);

			return;
		}

		// Beside a line, the columns keep the colour of their series.
		const own = geo.own[0];
		const mixed = geo.own.length < geo.series.length;

		// If any number is wider than its bar, every number goes above, so a narrow chart does not mix the two.
		const narrow = tooWide(values, barWidth, unit);

		const inside = segs.map(
			(seg, index) => labels === "inside" && !narrow && !seg.missing && tallEnough(values[index], Math.abs(baseline - y(seg.value)), unit)
		);

		// A number inside is at the end of its column, as far from it as the widest number is from the sides.
		// Digits are about 56% of the line height; a column too short for that has its number in the middle.
		const digits = values[0] ? sizeOf(values[0]).height * unit * 0.56 : 0;
		let side = Number.POSITIVE_INFINITY;
		for (const [index, label] of values.entries()) if (inside[index]) side = Math.min(side, (barWidth - sizeOf(label).width * unit) / 2);

		segs.forEach((seg, index) => {
			const end = y(seg.value);

			// A column below zero hangs from the baseline, with its number under it.
			const below = seg.value < 0;

			// A missing value has no bar; its label stands where the bar would.
			if (seg.missing) {
				placeAt(values[index], cx(index), baseline - 4 * unit, VIEWBOX_WIDTH, height);
				values[index].dataset.place = "outside";
				return;
			}

			// A value of zero has no column. A very small one is at least one unit, on its own side of the baseline.
			const tall = Math.max(Math.abs(baseline - end), 1);

			if (seg.value !== 0)
				svg.appendChild(
					svgEl("rect", {
						class: withRow(BAR_CLASS, seg),
						"data-kind": seg.kind,
						"data-row": index + 1,
						...(below && { "data-grow": "down" }),
						x: cx(index) - barWidth / 2,
						y: below ? baseline : baseline - tall,
						width: barWidth,
						height: tall,
						...endOf(geo, below ? "bottom" : "top"),
						style: timing("--i", seg.slot),
						...(mixed && seriesMark(geo, seg, own)),
					})
				);

			// Measured from the end of the column towards the baseline, up or down.
			const toward = below ? -1 : 1;
			const pad = Math.min(Math.max(side, digits * END_GAP), (Math.abs(baseline - end) - digits) / 2);

			const along =
				insideAlign === "center"
					? (end + baseline) / 2
					: insideAlign === "start"
						? baseline - toward * (pad + digits / 2)
						: end + toward * (pad + digits / 2);

			const outside = below ? end + 4 * unit : end - 4 * unit;
			placeAt(values[index], cx(index), inside[index] ? along : outside, VIEWBOX_WIDTH, height);
			values[index].dataset.place = inside[index] ? "inside" : below ? "below" : "outside";
			if (mixed && inside[index]) inkOf(values[index], geo, own);
		});

		svg.appendChild(
			svgEl("line", {
				class: RULE_CLASS,
				x1: 0,
				x2: VIEWBOX_WIDTH,
				y1: baseline,
				y2: baseline,
			})
		);
	},
};
