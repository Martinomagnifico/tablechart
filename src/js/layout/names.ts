// The names under a chart: they fit their columns, and line up with the charts next to it.
import { area, line } from "../charts/line";
import { CATEGORIES_CLASS, type Config, RULE_CLASS } from "../config";
import type { ChartState } from "../types";
import { largest } from "../shared/format";
import { fitTogether } from "./labels";
import { turnedOn } from "../shared/settings";
import { short } from "../draw/svg";
import { bottomOf, fills, inFlow } from "../shared/fill";

/** The room under the plot of a figure, in layout pixels: the names, and a legend under the chart. */
const scaleOf = (figure: HTMLElement): number => (figure.offsetHeight ? figure.getBoundingClientRect().height / figure.offsetHeight : 1);

const roomUnder = (figure: HTMLElement): number => {
	const plot = figure.querySelector(":scope > .tablechart-plot");
	if (!plot) return 0;
	const scale = scaleOf(figure);
	const bottom = Math.max(...[...figure.children].filter(inFlow).map((child) => bottomOf(child, scale)));
	return (bottom - plot.getBoundingClientRect().bottom) / scale;
};

/**
 * In a `data-chart-group`, charts on one line of the page get the same room under the plot, so their baselines line up.
 * Gives the charts with `fill` whose room changed: they need to be rendered again.
 */
export const lineUpNames = (figure: HTMLElement): HTMLElement[] => {
	const holder = figure.closest<HTMLElement>("[data-chart-group]");
	if (!holder) return [];
	const name = holder.getAttribute("data-chart-group");
	const holders = name ? Array.from(document.querySelectorAll<HTMLElement>(`[data-chart-group="${CSS.escape(name)}"]`)) : [holder];
	const rows = holders.flatMap((one) => Array.from(one.querySelectorAll<HTMLElement>(`.${CATEGORIES_CLASS}:not([data-place])`)));
	const before = rows.map((row) => row.style.minHeight);
	for (const row of rows) row.style.minHeight = "";

	const found = rows
		.map((row) => {
			const owner = row.closest("figure") as HTMLElement;
			return { row, tall: row.getBoundingClientRect().height / scaleOf(owner), under: roomUnder(owner), top: owner.getBoundingClientRect().top };
		})
		.filter(({ tall }) => tall > 0)
		.sort((first, second) => first.top - second.top);

	// Within a few pixels is the same line of the page; after a wrap, each line has its own height.
	for (let index = 0; index < found.length; ) {
		let end = index;
		while (end + 1 < found.length && found[end + 1].top - found[index].top < 4) end++;
		const line = found.slice(index, end + 1);
		// The row with the most room gets whole pixels, and the others the same room under the plot.
		const most = line.reduce((best, one) => (one.under > best.under ? one : best));
		const target = most.under + Math.ceil(most.tall) - most.tall;
		if (line.length > 1) for (const { row, tall, under } of line) row.style.minHeight = `${tall + target - under}px`;
		index = end + 1;
	}

	return rows.flatMap((row, index) => {
		const owner = row.closest("figure") as HTMLElement;
		const moved = Math.abs((Number.parseFloat(row.style.minHeight) || 0) - (Number.parseFloat(before[index]) || 0)) > 0.01;
		return moved && fills(owner) ? [owner] : [];
	});
};

/**
 * A name that the next rows repeat, such as a year over its months or Q1 over three months, is shown once, from its own row on.
 * Gives the length of the shortest run, 1 if no name repeats.
 */
const markRuns = (names: HTMLElement[]): number => {
	let shortest = Number.POSITIVE_INFINITY;

	for (const name of names) {
		name.removeAttribute("data-repeat");
		name.removeAttribute("data-run");
		name.style.removeProperty("--_run");
	}

	for (let index = 0; index < names.length; ) {
		const text = names[index].textContent?.trim() ?? "";
		let end = index + 1;
		while (end < names.length && text && names[end].textContent?.trim() === text) names[end++].setAttribute("data-repeat", "");

		if (end - index > 1) {
			names[index].setAttribute("data-run", "");
			names[index].style.setProperty("--_run", String(end - index));
		}

		shortest = Math.min(shortest, end - index);
		index = end;
	}

	return names.some((name) => name.hasAttribute("data-run")) ? shortest : 1;
};

export const fitNames = (state: ChartState, config: Config, height: number, unit: number): void => {
	const { rows, svg, type } = state;

	// Names under the plot shrink together, down to 70%, if one is wider than its column.
	// If they still do not fit, every second, third or more is shown, at full size, centred under its column.
	const nameRow = state.categories[0]?.parentElement;

	if (nameRow && type.categories !== "beside" && !type.centre) {
		// Held at its height while the names are measured at full size, so the page under it does not move for a moment.
		nameRow.style.height = `${nameRow.offsetHeight}px`;
		nameRow.removeAttribute("data-thinned");

		for (const name of state.categories) {
			name.removeAttribute("data-left-out");
			name.removeAttribute("data-edge");
		}

		markRuns(state.categories);
		const names = state.categories.filter((name) => name.offsetParent !== null);

		// A name over a run has the room of its run, from its own row to the next name.
		const edges = getComputedStyle(nameRow);
		const one = (nameRow.clientWidth - Number.parseFloat(edges.paddingLeft) - Number.parseFloat(edges.paddingRight)) / rows.length;

		const runOf = (name: HTMLElement) => Number(name.style.getPropertyValue("--_run")) || 1;

		const roomOf = (name: HTMLElement) => (name.hasAttribute("data-run") ? one * runOf(name) : name.clientWidth);

		// A run cut short at an end, such as the last days of a month, has no name if it is less than half a whole run, so it does not thin the whole runs.
		const longest = largest(names.map(runOf));

		for (const end of names.length > 2 ? [names.at(-1), names[0]] : []) {
			if (end && runOf(end) < longest / 2) {
				end.setAttribute("data-left-out", "");
				names.splice(names.indexOf(end), 1);
			}
		}

		const shortest = Math.min(...names.map(runOf));
		const fit = fitTogether(nameRow, names, (name) => ({ size: name.scrollWidth, room: roomOf(name) }), "--_name-fit");

		if (!fit && names.length > 1) {
			// The room of one column, without the padding of the row, which a name with its own padding may be wider than.
			const rowStyle = getComputedStyle(nameRow);
			const column = ((nameRow.clientWidth - Number.parseFloat(rowStyle.paddingLeft) - Number.parseFloat(rowStyle.paddingRight)) / rows.length) * shortest;
			nameRow.style.setProperty("--_name-fit", "1");
			nameRow.setAttribute("data-thinned", "");
			const widest = largest(names.map((name) => name.offsetWidth));
			const gap = 8;

			// A name at an end is inside the chart rather than centred, so it reaches further: the step leaves room for that too,
			// and the names stay evenly spaced.
			const step = Math.max(Math.ceil((widest + gap) / column), Math.ceil((1.5 * widest + gap) / column - 0.5), 1);

			names.forEach((name, index) => {
				if (index % step) name.setAttribute("data-left-out", "");
			});

			const kept = names.filter((name) => !name.hasAttribute("data-left-out"));
			const first = kept[0];
			const last = kept.at(-1);

			// Only a name that would stick out past the chart is moved in.
			const box = nameRow.getBoundingClientRect();
			const sticksOut = [first, last].map((name) => name?.getBoundingClientRect());
			if (first && sticksOut[0] && sticksOut[0].left < box.left) first.setAttribute("data-edge", "start");

			if (last && last !== first && sticksOut[1] && sticksOut[1].right > box.right - Number.parseFloat(rowStyle.paddingRight)) {
				last.setAttribute("data-edge", "end");

				// The last name is not always in the last column; if it now touches the one before it, it is left out.
				const before = kept.at(-2);
				if (before && before.getBoundingClientRect().right + gap > last.getBoundingClientRect().left) last.setAttribute("data-left-out", "");
			}
		}

		// Under a line or an area, a tick above each name shown, at the place of its row: also where the name moved in at an edge.
		const ticked = (type === line || type === area || !!type.ticks) && turnedOn(state.figure, "data-chart-ticks", config.ticks);
		nameRow.toggleAttribute("data-ticks", ticked);
		nameRow.style.removeProperty("--_tick-reach");

		if (ticked) {
			// Up to the baseline, a little above the foot of the plot; not to a zero line in the middle, with values below zero.
			const rule = Number(svg.querySelector(`.${RULE_CLASS}`)?.getAttribute("y1") ?? height);
			const reach = height - rule;
			if (reach > 0 && reach < 10 * unit) nameRow.style.setProperty("--_tick-reach", `${short(reach / unit)}px`);
			const box = nameRow.getBoundingClientRect();

			// In the row's own pixels, also on a slide that is scaled.
			const scale = box.width / (nameRow.offsetWidth || 1);
			const rowStyle = getComputedStyle(nameRow);
			const pad = Number.parseFloat(rowStyle.paddingLeft);
			const column = (nameRow.clientWidth - pad - Number.parseFloat(rowStyle.paddingRight)) / rows.length;

			state.categories.forEach((name, index) => {
				if (name.hasAttribute("data-left-out")) name.style.removeProperty("--_tick");
				else {
					const left = (name.getBoundingClientRect().left - box.left) / scale - nameRow.clientLeft;
					name.style.setProperty("--_tick", `${short(pad + (index + 0.5) * column - left)}px`);
				}
			});
		}

		nameRow.style.height = "";
	}
};
