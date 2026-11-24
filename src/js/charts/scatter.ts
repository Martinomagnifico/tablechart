import {
	avoidCollisions,
	type Box,
	groupColumn,
	groupOf,
	groupsOf,
	htmlEl,
	largest,
	LEGEND_CLASS,
	markerEl,
	NAME_CLASS,
	placeAt,
	POINT_CLASS,
	type Shape,
	short,
	sizeOf,
	VIEWBOX_WIDTH,
} from "../kit";
import { quadrant } from "../annotations/quadrant";
import type { ChartType, Row, Series } from "../types";
import { tableOf } from "../shared/table";

const SHAPES: Shape[] = ["circle", "triangle", "square", "diamond"];

// Where a name goes, in order of preference: right, left, above, below, then the corners.
const SIDES = ["right", "left", "above", "below", "right", "left", "right", "left"];

/** The value columns are x, y and the size of a bubble; a header with `data-group` names the groups. */
const fieldsOf = (series: Series[]) => {
	const values = series.flatMap((one, seriesIndex) => (one.group ? [] : [seriesIndex]));
	return { x: values[0], y: values[1], size: values[2] as number | undefined, group: groupColumn(series) };
};

/** Where a row's marker is, as text, so rows at the same place match; null without both numbers, or if its group is off. */
const placeOf = (row: Row, x: number, y: number): string | null =>
	row.off || row.cells[x]?.missing || row.cells[y]?.missing ? null : `${row.cells[x]?.value} ${row.cells[y]?.value}`;

// A group in a legend with toggles: a button that turns its points off and on. The last group that is on cannot be pressed.
const groupButton = (node: HTMLElement, off: boolean, lastOn: boolean): void => {
	node.inert = false;
	node.setAttribute("role", "button");
	node.setAttribute("aria-pressed", String(!off));
	node.toggleAttribute("data-off", off);
	if (lastOn && !off) node.setAttribute("aria-disabled", "true");
	else node.tabIndex = 0;
};

/** One marker per row, across by its first value and up by its second; a third value makes it a bubble. */
export const scatter: ChartType = {
	aspect: 0.62,
	categories: "beside",
	columns: true,
	axes: true,
	numbers: false,
	annotations: { quadrant },

	// A legend for the groups, and for the size of a bubble. With toggles, each group is a button; the size is not.
	text({ figure, plot, rows, series, config, groupsOff }) {
		const { x, y, size, group } = fieldsOf(series);

		// Rows at the same place share one name, with the number of the others: the name of the largest, or else the first.
		const names = plot.querySelector(":scope > .tablechart-categories")?.children ?? [];
		const places = new Map<string, number[]>();

		rows.forEach((row, rowIndex) => {
			const place = placeOf(row, x, y);
			if (place) places.get(place)?.push(rowIndex) ?? places.set(place, [rowIndex]);
		});

		const bigness = (rowIndex: number) => (size === undefined ? 0 : Math.abs(rows[rowIndex].cells[size]?.value ?? 0));

		for (const same of places.values()) {
			if (same.length < 2) continue;
			const shown = same.reduce((best, candidate) => (bigness(candidate) > bigness(best) ? candidate : best));

			for (const rowIndex of same) {
				const name = names[rowIndex] as HTMLElement | undefined;

				if (rowIndex === shown) name?.setAttribute("data-more", String(same.length - 1));
				else name?.setAttribute("data-same", "");
			}
		}

		const groups = groupsOf(rows, group);
		if (groups.length < 2 && size === undefined) return;
		const legend = document.createElement("div");
		legend.className = LEGEND_CLASS;
		const toggles = groupsOff && groups.length > 1;

		// Without toggles, screen readers read the groups in the table.
		if (!toggles) {
			legend.setAttribute("aria-hidden", "true");
			legend.inert = true;
		}

		const cells = Array.from(tableOf(figure)?.querySelectorAll(`tbody tr > td:nth-of-type(${group + 1})`) ?? []);

		const entry = (text: string, key: string | null | undefined) => {
			const node = htmlEl(NAME_CLASS, legend);
			node.dataset.place = "legend";
			node.dataset.line = "none";
			node.textContent = text;
			if (key && config.langattribute) node.setAttribute(config.langattribute, key);
			return node;
		};

		if (groups.length > 1)
			groups.forEach((name, groupIndex) => {
				const key = config.langattribute ? cells.find((td) => td.textContent?.trim() === name)?.getAttribute(config.langattribute) : null;
				const node = entry(name, key);
				node.dataset.marker = SHAPES[groupIndex % SHAPES.length];
				node.dataset.group = name;
				node.style.setProperty("--n", String(groupIndex));
				node.style.setProperty("--palette", `var(--tablechart-color-${groupIndex + 1})`);
				if (toggles) groupButton(node, groupsOff.has(name), groups.length - groupsOff.size === 1);
			});

		if (size !== undefined) entry(series[size].name, series[size].key).dataset.marker = "size";
		plot.after(legend);
	},

	draw(geo) {
		const { rows, series, x, y, frame, unit, svg, categories, height, config, plot } = geo;
		if (!x || !frame) return;
		const fields = fieldsOf(series);
		const groups = groupsOf(rows, fields.group);
		const several = groups.length > 1;

		// Both sizes are across; a bubble's area follows its value, from `--tablechart-bubble-min` up to `--tablechart-bubble-max`.
		const base = (geo.length("--tablechart-marker-size", "10px") ?? 10 * unit) / 2;
		const most = (geo.length("--tablechart-bubble-max", "24px") ?? 24 * unit) / 2;
		const least = (geo.length("--tablechart-bubble-min", "") ?? base * 1.2) / 2;

		const sizeCell = (row: Row) => (fields.size === undefined ? undefined : row.cells[fields.size]);

		const top = largest(rows.map((row) => Math.abs(sizeCell(row)?.value ?? 0)));

		const marks = rows.flatMap((row, rowIndex) => {
			const across = row.cells[fields.x];
			const up = row.cells[fields.y];
			if (row.off || !across || !up || across.missing || up.missing) return [];
			const cell = sizeCell(row);
			const radius = cell && !cell.missing && top > 0 ? Math.max(least, Math.sqrt(Math.abs(cell.value) / top) * most) : base;
			const groupIndex = several ? groups.indexOf(groupOf(row, fields.group)) : -1;
			return [{ rowIndex, px: x(across.value), py: y(up.value), radius, groupIndex }];
		});

		// The markers arrive from left to right, in at most seven stagger steps.
		const steps = Math.min(marks.length - 1, 6);
		plot.style.setProperty("--count", String(steps + 1));

		const timing = new Map(
			[...marks].sort((first, second) => first.px - second.px || first.rowIndex - second.rowIndex).map((mark, order) => [mark.rowIndex, steps ? short((order * steps) / (marks.length - 1)) : 0])
		);

		// Larger first, so a small marker is on top of a large one and the large one's name is placed first.
		const order = [...marks].sort((first, second) => second.radius - first.radius || first.rowIndex - second.rowIndex);

		for (const mark of order) {
			const shape = several ? SHAPES[mark.groupIndex % SHAPES.length] : "circle";

			svg.appendChild(
				markerEl(shape, mark.px, mark.py, mark.radius, {
					class: POINT_CLASS,
					"data-row": mark.rowIndex + 1,
					"data-marker": shape,
					style: `--i:${timing.get(mark.rowIndex)}; ${several ? `--n:${mark.groupIndex}; --palette:var(--tablechart-color-${mark.groupIndex + 1})` : ""}`,
				})
			);
		}

		// Each name beside its marker, where it covers no marker and no other name; else it is left out.
		const own = plot.parentElement?.getAttribute("data-chart-names");
		const named = own == null ? config.names : own !== "false";
		const gap = 4 * unit;

		// A little room along the axes, so a name does not touch them.
		const room: Box = [frame[0] + 1.5 * gap, frame[1], frame[2] - 1.5 * gap, frame[3] - 1.5 * gap];
		const [fx, fy, fw, fh] = room;

		const candidates = order.map(({ rowIndex, px, py, radius }): Box[] => {
			// A row that shares its place shows no name of its own: the one name there counts it.
			if (categories[rowIndex].hasAttribute("data-same")) return [];
			const { width, height: tall } = sizeOf(categories[rowIndex]);
			const labelWidth = width * unit;
			const labelHeight = tall * unit;
			const inset = labelHeight * 0.1;
			const distance = radius * 0.7 + gap / 2;

			// Without the space of the line height above and below the letters, so two names can stack as lines do.
			// Moved back inside the plot, so a marker near an edge can still have its name above or beside it.
			const box = (left: number, top: number): Box => [
				Math.max(fx, Math.min(left, fx + fw - labelWidth)),
				Math.max(fy, Math.min(top, fy + fh - labelHeight)) + inset,
				labelWidth,
				labelHeight - 2 * inset,
			];

			return [
				box(px + radius + gap, py - labelHeight / 2),
				box(px - radius - gap - labelWidth, py - labelHeight / 2),
				box(px - labelWidth / 2, py - radius - gap - labelHeight),
				box(px - labelWidth / 2, py + radius + gap),
				box(px + distance, py - distance - labelHeight),
				box(px - distance - labelWidth, py - distance - labelHeight),
				box(px + distance, py + distance),
				box(px - distance - labelWidth, py + distance),
			];
		});

		const chosen = named
			? avoidCollisions(candidates, marks.map(({ px, py, radius }): Box => [px - radius, py - radius, 2 * radius, 2 * radius]), room)
			: order.map(() => null);

		// A row without both numbers has no marker and no name.
		for (const label of categories) {
			label.hidden = true;
			label.dataset.missing = "";
		}

		order.forEach((mark, index) => {
			const label = categories[mark.rowIndex];
			const pick = chosen[index];
			label.hidden = false;
			delete label.dataset.missing;
			label.style.setProperty("--i", String(timing.get(mark.rowIndex)));
			label.toggleAttribute("data-left-out", pick === null);
			if (pick === null) return;
			label.dataset.side = SIDES[pick];
			const [left, top, , boxHeight] = candidates[index][pick];
			placeAt(label, left, top - (sizeOf(label).height * unit - boxHeight) / 2, VIEWBOX_WIDTH, height);
		});

		// The marker nearest the pointer, within a few pixels of its edge; inside two, the smaller one, which is on top.
		geo.rowAt = (sx, sy) => {
			let best: (typeof marks)[number] | null = null;
			let near = 6 * unit;

			for (const mark of marks) {
				const distance = Math.max(Math.hypot(mark.px - sx * unit, mark.py - sy * unit) - mark.radius, 0);

				if (distance < near || (distance === near && best && mark.radius < best.radius)) {
					near = distance;
					best = mark;
				}
			}

			return best ? best.rowIndex : null;
		};
	},

	// A scatter leaves names out, not numbers, so its tooltip shows names: the one pointed at, or all at the same place.
	tooltip(state, index) {
		const { x, y } = fieldsOf(state.series);
		const here = placeOf(state.rows[index], x, y);
		const same = state.rows.flatMap((row, rowIndex) => (rowIndex === index || (here !== null && placeOf(row, x, y) === here) ? [rowIndex] : []));

		// The same order wherever the pointer is on them: the name shown on the chart first, then table order.
		const shown = same.filter((rowIndex) => state.categories[rowIndex]?.hasAttribute("data-more"));
		const rest = same.filter((rowIndex) => !shown.includes(rowIndex));
		return [...shown, ...rest].map((rowIndex) => ({ name: state.categories[rowIndex]?.textContent ?? "", value: "" }));
	},
};
