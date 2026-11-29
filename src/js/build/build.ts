import { legendPlaceOf } from "../layout/legend-place";
import { note } from "../annotations/note";
import { patternOrder } from "../patterns/hook";
import {
	AUTOCONTRAST_PARTS,
	CHECK_PARTS,
	AXIS_CLASS,
	TICK_CLASS,
	CATEGORIES_CLASS,
	CROP_CLASS,
	CROPTEXT,
	CENTRE_CLASS,
	type Config,
	LEGEND_CLASS,
	NAME_CLASS,
	PLOT_CLASS,
	VALUES_CLASS,
	LIBRARY_NAME,
	SR_CLASS,
	VALUE_CLASS,
} from "../config";
import { decimalsIn, largest } from "../shared/format";
import { markerOf } from "../draw/markers";
import { stackTotal } from "../shared/stacks";
import { readSeries, readTable } from "./read-table";
import { stackValuesOf } from "./stack-values";
import { groupButton, groupColumn, groupOf, groupsOf } from "../shared/groups";
import { barGroupNames, readBarGroups } from "./bar-groups";
import { htmlEl, svgEl } from "../draw/svg";
import { debug } from "../shared/debug";
import { makeControls, planSteps, stepTo } from "../show/steps";
import { attachTooltip, releaseTooltip } from "../show/tooltip";
import { attachCrosshair } from "../show/crosshair/attach";
import { attachTouchDrag } from "../show/touch-drag";
import { writeNumber } from "../shared/numbers";
import type { ChartState, Motion, Row, Series } from "../types";
import { ANNOTATIONS, CHARTS } from "../charts/registry";
import { animated, axisRight, shapeOf, turnedOn } from "../shared/settings";
import { settleMasks } from "../show/shown";
import { tableOf } from "../shared/table";
import { makeRightAxis } from "./right-axis";

/** Three passes: keys, then every text element, then geometry. Geometry makes no text, so a translation script that sweeps once finds it all. */

// ---------------------------------------------------------------------------------------------------------------------------------

const textBefore = (node: Node): string => {
	let text = "";

	for (let sibling = node.previousSibling; sibling; sibling = sibling.previousSibling) {
		text = (sibling.textContent ?? "") + text;
		if (text.trim()) break;
	}

	return text.trim();
};

/** A hidden full stop before each line break in the title, so a screen reader pauses there. */
const pauseLines = (caption: HTMLElement): void => {
	for (const br of caption.querySelectorAll("br")) {
		if (br.previousElementSibling?.classList.contains(SR_CLASS)) continue;
		if (/[.!?:;,…]$/.test(textBefore(br))) continue;
		const stop = document.createElement("span");
		stop.className = SR_CLASS;
		stop.textContent = ". ";
		br.before(stop);
	}
};

/** The line under a chart whose first rows are cropped: a template a translation script can change, and the text filled from it. */
const cropNote = (figure: HTMLElement, config: Config): HTMLElement => {
	const line = document.createElement("p");
	line.className = CROP_CLASS;
	line.hidden = true;
	line.setAttribute("aria-hidden", "true");
	const template = document.createElement("span");
	template.dataset.template = "";
	template.hidden = true;
	const asked = config.croptext;
	const kind = figure.getAttribute("data-chart") ?? "";
	template.textContent = figure.dataset.chartCroptext ?? (typeof asked === "string" ? asked : (asked[kind] ?? asked.default ?? CROPTEXT));
	const keys = figure.getAttribute("data-chart-keys");
	if (keys && config.langattribute) template.setAttribute(config.langattribute, `${keys}-crop`);
	line.append(template, document.createElement("span"));
	return line;
};

/** A total row in a donut's table, so screen readers read the total with its name. */
const addTotalRow = (figure: HTMLElement, centre: HTMLElement, config: Config): HTMLElement | null => {
	const table = tableOf(figure);
	if (!table) return null;
	const made = table.querySelector<HTMLElement>("tfoot [data-chart-total]");

	if (made) {
		made.dataset.value = centre.dataset.value ?? "0";
		return made;
	}

	const row = (table.tFoot ?? table.createTFoot()).insertRow();
	const name = document.createElement("th");
	name.scope = "row";
	name.textContent = config.totallabel;
	const keys = figure.getAttribute("data-chart-keys");
	if (keys && config.langattribute) name.setAttribute(config.langattribute, `${keys}-total`);
	const cell = row.insertCell();
	cell.setAttribute("data-chart-total", "");
	cell.dataset.value = centre.dataset.value ?? "0";
	row.prepend(name);
	return cell;
};

/** The cell with `{total}` in the total row: the sum goes in it, and `data-chart-total` keeps it a sum when the chart is built again. */
const sumCell = (figure: HTMLElement, centre: HTMLElement): HTMLElement | null => {
	const cell = tableOf(figure)?.querySelector<HTMLElement>('tbody tr[data-kind="total"] td');
	if (!cell) return null;
	cell.setAttribute("data-chart-total", "");
	cell.dataset.value = centre.dataset.value ?? "0";
	return cell;
};

let captions = 0;

/** The title names the figure and its table, for screen readers. A name of their own is kept. */
const nameTable = (figure: HTMLElement): void => {
	const caption = figure.querySelector<HTMLElement>(":scope > figcaption");
	if (!caption) return;
	pauseLines(caption);

	const named = (element: Element) => element.hasAttribute("aria-label") || element.hasAttribute("aria-labelledby");

	const link = (element: Element) => {
		if (!caption.id) caption.id = `tablechart-caption-${++captions}`;
		element.setAttribute("aria-labelledby", caption.id);
	};

	// Not every browser names a figure after its figcaption; a div may not have a name.
	if (figure.tagName === "FIGURE" && !named(figure)) link(figure);
	const table = tableOf(figure);
	if (table && !named(table) && !table.querySelector(":scope > caption")) link(table);
};

/** Every six lines the points start again, with the next line style: 24 looks. */
const LINE_ROUNDS = [null, "dashed", "dotted", "dash-dot"] as const;

/** The look of each next line, unless its column header has its own: from `data-chart-lines`, the `lines` option, or else the 24 looks. Over columns, only the lines count. */
const lineStyles = (figure: HTMLElement, series: Series[], kind: string, config: Config): void => {
	const asked = figure.closest("[data-chart-lines]")?.getAttribute("data-chart-lines");
	let order = config.lines;

	if (asked) {
		try {
			order = JSON.parse(asked);
		} catch {
			console.warn(`[${LIBRARY_NAME}] data-chart-lines needs a JSON list, such as [{"marker":"none"}].`, figure);
		}
	}

	const lines = kind === "line" || kind === "area" ? series : series.filter((one) => one.chart);

	lines.forEach((one, index) => {
		if (!order?.length) {
			one.line ??= LINE_ROUNDS[Math.floor(index / 6) % LINE_ROUNDS.length];
			return;
		}

		const style = order[index % order.length];
		one.marker ??= style.marker || style.open !== undefined ? [style.marker, style.open ? "open" : "filled"].filter(Boolean).join(" ") : null;
		if (one.line === null && style.line !== "solid") one.line = style.line ?? null;
	});
};

// The parts of an option with parts, such as `autocontrast`, that are off: from the attribute of the figure, or else the option.
// `false` turns all of them off, an object some of them. Null if all are on.
const partsOff = (figure: HTMLElement, attribute: string, option: boolean | Record<string, boolean | undefined>, parts: readonly string[]): string | null => {
	const asked = figure.getAttribute(attribute);
	let value = option;

	if (asked !== null) {
		try {
			value = asked.trim() === "" ? true : JSON.parse(asked);
		} catch {
			debug.log(`${attribute}="${asked}" is not true, false or an object such as {"${parts[0]}": false}.`, figure);
		}
	}

	const off = parts.filter((part) => value === false || (typeof value === "object" && value?.[part] === false));
	return off.length ? off.join(" ") : null;
};

// Sets or takes away an attribute on the figure, such as `data-autocontrast` with the parts that are off.
const setOrRemove = (figure: HTMLElement, name: string, value: string | null): void => {
	if (value) figure.setAttribute(name, value);
	else figure.removeAttribute(name);
};

/** `data-chart-legend`, or else the `legend` option: true, false or "toggle". */
const legendOf = (figure: HTMLElement, config: Config): boolean | "toggle" => {
	const asked = figure.getAttribute("data-chart-legend");
	if (asked === null) return config.legend;
	return asked === "toggle" ? "toggle" : asked !== "false";
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Pass 2: everything a reader will read, before a translation script looks. */
export const build = (
	figure: HTMLElement,
	config: Config,
	asKind: string | null = null,
	off: ReadonlySet<number> = new Set(),
	groupsOff: ReadonlySet<string> = new Set()
): ChartState | null => {
	// `asKind` builds the chart as another kind, such as a column chart as a bar chart on a narrow screen.
	const kind = asKind ?? (figure.getAttribute("data-chart") || "column");
	const type = CHARTS[kind];

	if (!type) {
		console.warn(
			`[${LIBRARY_NAME}] Unknown chart type "${kind}". Known types: ${Object.keys(CHARTS).join(", ")}.`
		);

		figure.setAttribute("data-chart-empty", "");
		return null;
	}

	const rows = readTable(figure, config.langattribute);

	if (!rows.length) {
		console.warn(
			tableOf(figure)
				? `[${LIBRARY_NAME}] A chart has no rows in its table, so there is nothing to draw.`
				: `[${LIBRARY_NAME}] A chart has no table, so there is nothing to draw.`,
			figure
		);

		figure.setAttribute("data-chart-empty", "");
		return null;
	}

	nameTable(figure);
	for (const [index, row] of rows.entries()) row.index = index;

	let series = readBarGroups(figure, kind, type, rows, readSeries(figure, rows, config.langattribute));

	if (series.length > 1 && !type.series && !type.columns) {
		console.warn(
			`[${LIBRARY_NAME}] A ${kind} chart uses only the first of its ${series.length} value columns.`
		);

		series = series.slice(0, 1);
	}

	// A line over the columns: `data-chart="line"` on a header, in a chart that takes it, and not on every header.
	if (series.some((one) => one.chart)) {
		const problem = !type.lines
			? `A ${kind} chart cannot draw a series as a line.`
			: series.every((one) => one.chart)
				? `Every series has data-chart="line", so the chart is a line chart: set data-chart="line" on the figure.`
				: null;

		if (problem) {
			console.warn(`[${LIBRARY_NAME}] ${problem}`);
			series = series.map((one) => ({ ...one, chart: null }));
		}
	}

	// A second value axis: `data-axis="right"` on some headers, in a chart that takes it.
	if (series.some((one) => one.axis === "right")) {
		const problem = !type.twoAxes
			? `A ${kind} chart has one value axis, so data-axis="right" does nothing.`
			: series.every((one) => one.axis === "right")
				? `Every series has data-axis="right": set data-chart-axis="right" on the figure to put the value axis on the right.`
				: null;

		if (problem) {
			console.warn(`[${LIBRARY_NAME}] ${problem}`);
			series = series.map((one) => ({ ...one, axis: "left" }));
		}
	}

	const twoAxes = series.some((one) => one.axis === "right");
	lineStyles(figure, series, kind, config);

	// A series turned off in the legend keeps its place, colour and marker; its cells count as missing, so the scale fits the rest.
	const toggles = series.length > 1 && !type.columns && !type.centre && legendOf(figure, config) === "toggle";

	if (toggles && off.size && off.size < series.length) {
		series = series.map((one, index) => (off.has(index) ? { ...one, off: true } : one));
		const firstOn = series.findIndex((one) => !one.off);

		for (const row of rows) {
			for (const index of off) {
				if (row.cells[index]) row.cells[index] = { ...row.cells[index], missing: true, value: 0, off: !row.cells[index].missing };
			}

			// A row on its own is its first series, which must be one that is on.
			Object.assign(row, row.cells[firstOn] ?? row.cells[0]);
		}
	}

	// With every series of one axis turned off, the chart has one value axis, on the side of the series that are on.
	const onSide = (side: "left" | "right") => series.some((one) => !one.off && one.axis === side);

	const bothSides = twoAxes && onSide("left") && onSide("right");
	const lined = series.some((one) => one.chart);
	const several = series.length > 1;

	// Groups: on a scatter chart the names in its group column, on a bar or column chart the group of each row.
	// A group turned off in the legend stays in the table. The last group that is on stays on.
	// On a donut or pie, each slice is a group of its own, so its name in the key turns it off and on.
	const groups = type.columns ? groupsOf(rows, groupColumn(series)) : type.centre ? rows.flatMap((row) => (row.isTotal ? [] : [row.label])) : barGroupNames(rows);
	const groupToggles = groups.length > 1 && legendOf(figure, config) === "toggle";
	const groupsAreOff = groupToggles && groups.some((group) => !groupsOff.has(group)) ? groupsOff : new Set<string>();

	// A scatter chart keeps its scale and leaves out the points; on a bar chart the rows leave, so the other bars close up.
	if (groupToggles && type.columns) for (const row of rows) row.off = groupsAreOff.has(groupOf(row, groupColumn(series)));
	if (groupToggles && type.centre) for (const row of rows) row.off = !row.isTotal && groupsAreOff.has(row.label);
	if (groupToggles && !type.columns && !type.centre) rows.splice(0, rows.length, ...rows.filter((row) => !groupsAreOff.has(row.group ?? "")));

	// Bars in the colours of their groups share the colour steps as series do.
	const grouped = !type.columns && !type.centre && groups.length > 1;
	if (grouped) figure.style.setProperty("--_series-count", String(groups.length));

	// How many lines or bars share the colour steps, so the last is not too light.
	if (several) figure.style.setProperty("--_series-count", String(series.length));

	// A type that stacks itself, such as a diverging chart, is always stacked.
	const stackAsked = figure.hasAttribute("data-chart-stack") || !!type.stack;

	if (stackAsked && !type.stackable)
		console.warn(`[${LIBRARY_NAME}] A ${kind} chart cannot be stacked.`);

	if (stackAsked && lined) console.warn(`[${LIBRARY_NAME}] A chart with a line cannot be stacked.`);
	if (stackAsked && twoAxes) console.warn(`[${LIBRARY_NAME}] A chart with two value axes cannot be stacked.`);
	const stacked = stackAsked && !!type.stackable && several && !lined && !twoAxes;
	const ownStack = type.stack;
	const stack = stacked && ownStack ? (row: Row) => ownStack(row, series) : undefined;

	// Hidden from screen readers: they read the table, which has the same numbers and names.
	const plot = document.createElement("div");
	plot.className = PLOT_CLASS;
	plot.setAttribute("aria-hidden", "true");
	const svg = svgEl("svg", { role: "presentation", focusable: "false" });
	plot.appendChild(svg);

	// The chart goes where the table is, so the author decides what is above and under it, such as a summary.
	const spot = figure.querySelector(":scope > table");

	const put = (node: HTMLElement) => (spot ? spot.before(node) : figure.append(node));

	put(plot);

	// The marks take their decimal places from the marks alone; the middle keeps the total's own.
	const marked = type.centre ? rows.filter((row) => !row.isTotal) : rows;

	const decimals = Math.max(
		0,
		largest(marked.flatMap((row) => row.cells.slice(0, series.length).map((cell) => decimalsIn(cell.number))))
	);

	const decimalsOf = (seriesIndex: number) => largest(rows.map((row) => decimalsIn(row.cells[seriesIndex]?.number ?? "")));

	const columnDecimals = series.map((_one, seriesIndex) => Math.max(0, decimalsOf(seriesIndex)));

	// All numbers in one element, so a chart without steps can fade them in at once.
	const numbers = document.createElement("div");
	numbers.className = VALUES_CLASS;
	plot.appendChild(numbers);

	const seriesValues = series.map((_one, seriesIndex) =>
		rows.map((row, rowIndex) => {
			const cell = row.cells[seriesIndex] ?? row.cells[0];
			const node = htmlEl(VALUE_CLASS, numbers);
			node.classList.add(...row.classes);
			node.dataset.value = String(cell.value);
			if (cell.prefix) node.dataset.prefix = cell.prefix;
			if (cell.suffix) node.dataset.suffix = cell.suffix;
			if (cell.missing) node.dataset.missing = cell.raw;
			if (series[seriesIndex].off) node.dataset.off = "";
			if (several) node.dataset.series = String(seriesIndex + 1);

			// A number of a line over columns keeps its size when the columns are grouped.
			if (lined && series[seriesIndex].chart) node.dataset.lined = "";

			// The fields of a mark, such as x and y, each keep the decimal places of their own column; as do series on two axes.
			if (type.columns || twoAxes) node.dataset.decimals = String(columnDecimals[seriesIndex]);
			node.dataset.row = String(rowIndex + 1);
			node.style.setProperty("--i", String(row.slot));
			if (type.numbers === false && (seriesIndex || rowIndex)) node.dataset.place = "none";
			return node;
		})
	);

	const values = seriesValues[0];

	const shows = stacked && type.totals ? stackValuesOf(figure, config, rows, series, stack) : null;

	const totals =
		shows?.totals
			? rows.map((row, rowIndex) => {
					const node = htmlEl(VALUE_CLASS, numbers);
					node.classList.add(...row.classes);
					node.dataset.kind = "total";
					node.dataset.row = String(rowIndex + 1);
					node.dataset.value = String(stackTotal(row, series.length, stack));
					const first = row.cells[0];
					if (first.prefix) node.dataset.prefix = first.prefix;
					if (first.suffix) node.dataset.suffix = first.suffix;
					node.style.setProperty("--i", String(row.slot));
					return node;
				})
			: [];

	const last = rows[rows.length - 1];
	const focused = series.some((one) => one.focus);
	const legendAsked = figure.getAttribute("data-chart-legend");

	// With two value axes, the names go in a legend: at the ends of the lines they would take room from both axes.
	// The groups of a bar or column chart are always in a legend, unless it is turned off.
	const legend =
		(several && !type.columns && (legendAsked === null ? !!config.legend || type.legend !== undefined || twoAxes : legendAsked !== "false")) ||
		(grouped && legendAsked !== "false")
			? document.createElement("div")
			: null;

	if (legend) {
		legend.className = LEGEND_CLASS;

		// With toggles, the names are buttons; without, screen readers read the names in the table.
		if (!toggles && !(grouped && groupToggles)) {
			legend.setAttribute("aria-hidden", "true");
			legend.inert = true;
		}
	}

	const lineSeries = series.filter((one) => one.chart);
	const on = series.filter((one) => !one.off);
	const lastOn = on.length === 1 ? on[0] : null;

	const names = several && !type.columns
		? series.map((one, seriesIndex) => {
				const node = htmlEl(NAME_CLASS, legend ?? plot);
				if (legend) node.dataset.place = "legend";
				const swatch = one.chart ? undefined : (type.legend ?? type.swatch);
				if (swatch) node.dataset.swatch = swatch;
				node.textContent = one.name;

				// A step line has no points, so its legend sample has none.
				if (!swatch && shapeOf(figure, config) !== "step") {
					// Over columns, a line takes its marker as the first of the lines, as it does on the chart.
					const marker = one.chart ? markerOf(lineSeries, lineSeries.indexOf(one)) : markerOf(series, seriesIndex);
					node.dataset.marker = marker.shape;
					node.toggleAttribute("data-open", marker.open);
				}

				if (one.line && !swatch) node.dataset.line = one.line;
				if (one.key && config.langattribute) node.setAttribute(config.langattribute, one.key);
				node.dataset.series = String(seriesIndex + 1);

				if (toggles) {
					node.inert = false;
					node.setAttribute("role", "button");
					node.setAttribute("aria-pressed", String(!one.off));
					node.toggleAttribute("data-off", !!one.off);

					// The last series that is on stays on, so its name cannot be pressed or reached with Tab.
					if (lastOn === one) node.setAttribute("aria-disabled", "true");
					else node.tabIndex = 0;
				}

				node.style.setProperty("--n", String(seriesIndex));
				node.style.setProperty("--palette", `var(--tablechart-color-${seriesIndex + 1})`);
				node.style.setProperty("--m", focused && !one.focus ? "1" : "0");
				node.style.setProperty("--i", String(last.slot));
				return node;
			})
		: [];

	// The groups of a bar or column chart, each with a square in its colour; with toggles, each is a button.
	if (grouped && legend) {
		const cells = Array.from(tableOf(figure)?.querySelectorAll("tbody td") ?? []);

		for (const [index, name] of groups.entries()) {
			const node = htmlEl(NAME_CLASS, legend);
			node.dataset.place = "legend";
			node.dataset.swatch = type.legend ?? "box";
			node.dataset.group = name;
			node.dataset.groupIndex = String(index + 1);
			node.textContent = name;
			const key = config.langattribute ? cells.find((td) => td.textContent?.trim() === name)?.getAttribute(config.langattribute) : null;
			if (key && config.langattribute) node.setAttribute(config.langattribute, key);
			node.style.setProperty("--n", String(index));
			node.style.setProperty("--palette", `var(--tablechart-color-${index + 1})`);
			node.style.setProperty("--i", String(last.slot));
			if (groupToggles) groupButton(node, groupsAreOff.has(name), groups.length - groupsAreOff.size === 1);
		}
	}

	// Made with the rest of the text, so a translation script finds it; `relabel` fills it.
	const centre = type.centre ? htmlEl(CENTRE_CLASS, plot) : null;

	const stated = rows.find((row) => row.isTotal);

	if (centre) {
		// A total row with `{total}` is the sum of the slices that are on, as is the middle of a chart without a total row.
		const whole = stated && !stated.sums
			? stated.value
			: rows.reduce((sum, row) => sum + (row.isTotal || row.off ? 0 : Math.abs(row.value)), 0);

		centre.dataset.value = String(whole);
		if (stated && !stated.sums) centre.dataset.decimals = String(decimalsIn(stated.number));
	}

	// A total that Tablechart works out is in the table, so screen readers read it: in the cell with `{total}`, or in a row it adds.
	const totalCell = !centre ? null : stated?.sums ? sumCell(figure, centre) : stated ? null : addTotalRow(figure, centre, config);

	// Beside means inside the plot, and the chart places each name itself.
	const beside = type.categories === "beside";
	const categories = document.createElement("div");
	categories.className = CATEGORIES_CLASS;

	// `inert` as well as `aria-hidden`: Safari with VoiceOver reads the names otherwise.
	categories.setAttribute("aria-hidden", "true");
	categories.inert = true;

	// With toggles, the names in the key of a donut or pie are buttons.
	if (type.centre && groupToggles) {
		categories.removeAttribute("aria-hidden");
		categories.inert = false;
	}

	if (beside) categories.dataset.place = "beside";
	else if (type.centre) categories.dataset.place = "key";

	categories.style.setProperty("--_columns", String(rows.length));
	let slice = 0;

	for (const [index, row] of rows.entries()) {
		const span = document.createElement("span");
		span.classList.add(...row.classes);

		// The short name, if the row has one; its key then ends in `-short`, so a translation script gives it a short name too.
		span.textContent = row.short ?? row.label;
		if (row.key && config.langattribute) span.setAttribute(config.langattribute, row.short ? `${row.key}-short` : row.key);

		if (type.centre) {
			span.dataset.kind = row.isTotal ? "total" : "slice";

			if (!row.isTotal) {
				span.dataset.slice = String(slice + 1);
				span.style.setProperty("--n", String(slice));
				span.style.setProperty("--palette", `var(--tablechart-color-${slice + 1})`);
				slice += 1;

				if (groupToggles) {
					span.dataset.group = row.label;
					groupButton(span, !!row.off, groups.length - groupsAreOff.size === 1);
				}
			}
		}

		span.style.setProperty("--i", String(row.slot));
		span.dataset.row = String(index + 1);
		categories.appendChild(span);
	}

	// How many slices share the colour steps, for a range from one colour to another.
	if (type.centre) figure.style.setProperty("--_slice-count", String(slice));

	if (beside) plot.appendChild(categories);
	else put(categories);

	if (legend) put(legend);
	if (type.minBand) put(cropNote(figure, config));

	// The headers of the first two value columns are the titles of the axes; layout makes the numbers along them.
	const fields = series.filter((one) => !one.group);

	// Off by default on the other types: `data-chart-axis` adds the numbers along the value axis, `data-chart-grid` the gridlines.
	// With two value axes, both have their numbers: without them, the scales cannot be told apart.
	const valueAxis = twoAxes || (!type.axes && !type.centre && turnedOn(figure, "data-chart-axis", config.axis || !!type.valueAxis));

	const axes = type.axes
		? {
				titles: fields.slice(0, 2).map((one, index) => {
					const title = htmlEl(`${AXIS_CLASS}-title`, plot);
					title.dataset.axis = index ? "y" : "x";
					title.textContent = one.name;
					if (one.key && config.langattribute) title.setAttribute(config.langattribute, one.key);
					return title;
				}),
				ticks: htmlEl(`${TICK_CLASS}s`, plot),
				numbers: true,
				right: false,
			}
		: valueAxis || (!type.centre && turnedOn(figure, "data-chart-grid", config.grid))
			? {
					titles: [],
					ticks: htmlEl(`${TICK_CLASS}s`, plot),
					numbers: valueAxis,
					right: twoAxes ? !bothSides && onSide("right") : type.categories !== "beside" && axisRight(figure, config),
				}
			: null;

	const rightAxis = bothSides ? makeRightAxis(plot, series, config) : null;
	type.text?.({ figure, plot, rows, series, config, groupsOff: groupToggles ? groupsAreOff : null });

	// The legend, or one a type makes itself after the plot, such as the groups of a scatter chart. At the top, it goes between
	// the title and the plot; inside the plot, the layout puts it in a free corner.
	const legendElement = legend ?? (plot.nextElementSibling?.classList.contains(LEGEND_CLASS) ? (plot.nextElementSibling as HTMLElement) : null);
	if (legendElement && legendPlaceOf(figure, config) === "top") {
		legendElement.dataset.place = "top";
		plot.before(legendElement);
	}

	// A chart that steps (`data-fragment`) builds a step at a time, from left to right. Without animation it is shown whole.
	// A scatter chart has one step: the whole chart arrives together, after its axes and a quadrant, with `data-fragment` on the figure.
	const plan = animated(figure, config) ? planSteps(figure, Boolean(type.axes)) : null;

	if (type.axes && tableOf(figure)?.querySelector("tbody [data-fragment], thead [data-fragment]"))
		debug.log(`A ${kind} chart has one step, with data-fragment on the figure; so its rows and columns get no separate steps.`, figure);

	if (plan) figure.setAttribute("data-steps", "");

	setOrRemove(figure, "data-autocontrast", partsOff(figure, "data-chart-autocontrast", config.autocontrast, AUTOCONTRAST_PARTS));
	setOrRemove(figure, "data-checks", partsOff(figure, "data-chart-checks", config.checks, CHECK_PARTS));

	const patterns = patternOrder(figure, config, series, kind, rows.length);
	if (patterns) figure.setAttribute("data-patterns", JSON.stringify(patterns));
	else figure.removeAttribute("data-patterns");
	const keys = figure.getAttribute("data-chart-keys");

	const controls =
		plan && config.controls
			? makeControls(
					{ previous: config.previouslabel, next: config.nextlabel, hint: config.stephint },
					{ previous: keys && `${keys}-previous`, next: keys && `${keys}-next`, hint: keys && `${keys}-step` },
					config.langattribute
				)
			: null;

	if (controls) put(controls);

	const annotations = Array.from(figure.querySelectorAll<HTMLElement>("[data-annotation]"))
		.map((spec) => {
			const name = spec.getAttribute("data-annotation") as string;
			const annotationType = ANNOTATIONS[name];

			if (!annotationType) {
				console.warn(
					`[${LIBRARY_NAME}] Unknown annotation "${name}". Known annotations: ${Object.keys(ANNOTATIONS).join(", ")}.`
				);

				return null;
			}

			const asked = Number.parseInt(spec.getAttribute("data-series") ?? "1", 10);
			const index = asked >= 1 && asked <= series.length ? asked - 1 : 0;

			if (asked !== index + 1)
				console.warn(
					`[${LIBRARY_NAME}] An annotation reads line ${asked}, which is not there; it reads line 1.`
				);

			return {
				spec,
				type: annotationType,
				badge: annotationType.create(spec, plot),
				series: index,
				after: rows.length,
			};
		})
		.filter((annotation): annotation is NonNullable<typeof annotation> => annotation !== null);

	// A row with a cell in a column with `data-note` gets a note on a chart with its rows across. The note is in the table,
	// with its row, so it is not written again for screen readers.
	if (!beside && !type.centre && !type.axes)
		for (const [index, row] of rows.entries()) {
			if (!row.note) continue;
			const spec = document.createElement("span");
			spec.dataset.annotation = "note";
			spec.dataset.row = String(index + 1);
			spec.textContent = row.note;
			if (row.noteKey) spec.setAttribute("data-i18n", row.noteKey);
			annotations.push({ spec, type: note, badge: note.create(spec, plot), series: 0, after: rows.length });
		}

	if (animated(figure, config)) figure.setAttribute("data-animate", motionOf(figure, kind, config, Boolean(plan)));

	const state: ChartState = {
		figure,
		plot,
		svg,
		rows,
		decimals,
		type,
		values,
		series,
		seriesValues,
		names: legend ? [] : names,
		legendElement,
		categories: Array.from(categories.children) as HTMLElement[],
		centre,
		axes,
		rightAxis,
		stacked,
		stack,
		groups,
		groupsOff: groupToggles ? groupsAreOff : null,
		partsShown: shows?.parts,
		totals,
		totalCell,
		rowAt: null,
		rowBox: null,
		pointOf: null,
		crossingOf: null,
		crosshair: null,
		annotations,
		checks: [],
		plan,
		step: 0,
		controls,
	};

	// Once every mark has moved into place, the masks that waited are put on.
	const settle = () => settleMasks(figure, svg);

	svg.addEventListener("transitionend", settle);
	svg.addEventListener("transitioncancel", settle);

	controls?.addEventListener("click", (event) => {
		const go = (event.target as Element).closest("button")?.dataset.go;
		if (go) stepTo(state, state.step + (go === "next" ? 1 : -1));
	});

	stepTo(state, 0, true);
	const own = figure.getAttribute("data-chart-tooltip");
	const tooltip = own === "false" ? false : own === "auto" || own === "crosshair" ? own : own !== null ? true : config.tooltip;

	// A crosshair is for a line, an area or a type that has one; another chart gets the tooltip.
	if (tooltip === "crosshair" && (kind === "line" || kind === "area" || type.crosshair)) attachCrosshair(state);
	else if (tooltip) attachTooltip(state, config, tooltip === "auto");
	if (tooltip) attachTouchDrag(state.plot, figure, config, () => tooltip !== "auto" || figure.hasAttribute("data-left-out"));

	relabel(state, config);
	return state;
};

// ---------------------------------------------------------------------------------------------------------------------------------

const MOTIONS: Record<string, Motion> = { grow: "grow", sweep: "sweep" };

/**
 * How a chart builds: the figure's `data-chart-animate`, or else the option, or else the default of its kind.
 * A line or area sweeps by default; a donut, a pie and a waterfall grow, and can sweep; columns and bars only grow.
 * A line or area with steps sweeps.
 */
const motionOf = (figure: HTMLElement, kind: string, config: Config, steps: boolean): Motion => {
	const lines = kind === "line" || kind === "area";
	const asked: Motion | undefined = MOTIONS[figure.getAttribute("data-chart-animate") ?? ""] ?? MOTIONS[String(config.animate)];
	if (lines) return steps ? "sweep" : (asked ?? "sweep");
	return ["donut", "pie", "waterfall"].includes(kind) ? (asked ?? "grow") : "grow";
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Numbers are reformatted in place, so a language change costs no redraw. */
export const relabel = (state: ChartState, config: Config): void => {
	const values = [...state.seriesValues.flat(), ...state.totals, ...(state.totalCell ? [state.totalCell] : [])];

	for (const node of state.centre ? [...values, state.centre] : values) {
		if (node.dataset.missing !== undefined) node.textContent = node.dataset.missing;
		else writeNumber(node, node.dataset.decimals ? Number(node.dataset.decimals) : state.decimals, config.locale);
	}
};

/** Removes what `build` added, so the chart can be built again. */
export const unbuild = (state: ChartState): void => {
	releaseTooltip(state);
	state.crosshair?.hide();
	state.plot.remove();
	state.categories[0]?.parentElement?.remove();
	state.legendElement?.remove();
	state.controls?.remove();
};
