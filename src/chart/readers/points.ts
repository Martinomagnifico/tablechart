// A scatter chart: the first value column is the place across, the second the place up, a third the size of a bubble. With a
// column with `data-group`, each group becomes a series, so its colour, shape, legend name and toggle are those of a series.
import { labelMarkup, LIBRARY_NAME } from "../kit";
import type { Data } from "../data";
import type { Format } from "../format";

export interface Points {
	/** By row, the value across and up, and the size of its bubble; null where a cell has no number. */
	x: (number | null)[];
	y: (number | null)[];
	size: (number | null)[] | null;

	/** How each of those columns writes its numbers. */
	formats: { x: Format; y: Format; size: Format | null };

	/** The headers of the two columns, the titles of the axes, and of the size column, the name of its entry in the legend. */
	titles: { x: string; y: string; size: string | null };

	/** The translation keys of those headers. */
	keys: { x: string | null; y: string | null; size: string | null };

	/** A quadrant (`data-annotation="quadrant"`): where its lines are asked for, and the name of each corner as markup. */
	quadrant?: Quadrant;
}

export interface Quadrant {
	x: string | null;
	y: string | null;
	corners: { corner: string; markup: string }[];
}

const CORNERS = ["top left", "top right", "bottom left", "bottom right"];

/** The quadrant of the figure, with its corners in any word order, as published; a corner it does not know is reported. */
const quadrantOf = (figure: HTMLElement): Quadrant | undefined => {
	const spec = figure.querySelector<HTMLElement>(':scope > .chart-annotations > [data-annotation="quadrant"]');
	if (!spec) return undefined;

	const corners = Array.from(spec.querySelectorAll<HTMLElement>("[data-corner]")).flatMap((element) => {
		const words = (element.getAttribute("data-corner") ?? "").toLowerCase().split(/\s+/);
		const corner = `${words.find((word) => word === "top" || word === "bottom")} ${words.find((word) => word === "left" || word === "right")}`;
		if (CORNERS.includes(corner)) return [{ corner, markup: labelMarkup(element) }];
		console.warn(`[${LIBRARY_NAME}] A quadrant has a corner "${element.getAttribute("data-corner")}". It takes ${CORNERS.join(", ")}.`);
		return [];
	});

	return { x: spec.getAttribute("data-x"), y: spec.getAttribute("data-y"), corners };
};

/** The translation key of each group, from the first cell with its name in the column with `data-group`. */
const groupKeys = (figure: HTMLElement, names: string[], attribute: string | undefined): (string | null)[] => {
	const head = Array.from(figure.querySelectorAll("thead tr:last-child > *")).findIndex((cell) => cell.hasAttribute("data-group"));
	if (!attribute || head < 0) return names.map(() => null);
	const cells = Array.from(figure.querySelectorAll(`tbody tr > :nth-child(${head + 1})`));
	return names.map((name) => cells.find((cell) => cell.textContent?.trim() === name)?.getAttribute(attribute) ?? null);
};

export const pointsOf = (figure: HTMLElement, data: Data): Data => {
	const [x, y, size] = [0, 1, 2].map((column) => data.values[column] ?? null);
	const across = x ?? data.names.map(() => null);
	const up = y ?? data.names.map(() => null);

	// With two groups or more, a series per group; a row without a group is in a series after them.
	const rowGroups = data.rowGroups ?? [];
	const names = [...new Set(rowGroups.filter(Boolean))];
	const groups = names.length > 1 ? (rowGroups.every(Boolean) ? names : [...names, ""]) : [""];
	const keys = groups.length > 1 ? groupKeys(figure, groups, data.keyAttribute) : [data.series[1]?.key ?? null];
	const column = data.series[1] ?? data.series[0];

	const points: Points = {
		x: across,
		y: up,
		size: size,
		formats: { x: data.formats[0], y: data.formats[1] ?? data.formats[0], size: size ? data.formats[2] : null },
		titles: { x: data.series[0]?.name ?? "", y: data.series[1]?.name ?? "", size: size ? (data.series[2]?.name ?? "") : null },
		keys: { x: data.series[0]?.key ?? null, y: data.series[1]?.key ?? null, size: size ? (data.series[2]?.key ?? null) : null },
		quadrant: quadrantOf(figure),
	};

	const rowCount = data.names.length;
	const groupedValues: (number | null)[][] = Array.from({ length: groups.length }, () => new Array<number | null>(rowCount).fill(null));

	if (groups.length === 1) {
		const target = groupedValues[0];
		for (let row = 0; row < rowCount; row++) {
			if (across[row] !== null && up[row] !== null) target[row] = up[row];
		}
	} else {
		const groupIndex = new Map<string, number>();
		groups.forEach((name, index) => groupIndex.set(name, index));
		for (let row = 0; row < rowCount; row++) {
			if (across[row] !== null && up[row] !== null) {
				const target = groupIndex.get(rowGroups[row] ?? "");
				if (target !== undefined) groupedValues[target][row] = up[row];
			}
		}
	}

	return {
		...data,
		points,
		rowGroups: undefined,
		pinned: undefined,
		series: groups.map((name, group) => ({ ...column, name: name || column.name, key: keys[group], focus: false, pattern: null, marker: null })),
		values: groupedValues,
		formats: groups.map(() => points.formats.y),
	};
};
