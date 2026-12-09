// The columns after the series of a drawn type, such as a size: out of the series, and into the tooltip.
import type { Data } from "../data";
import type { Scene } from "../scene";
import { written } from "../format";
import type { TipLine } from "../interaction/tip-content";

/** The first `count` columns stay series; the others go to `more`, so they get no colour and no legend entry. */
export const splitMore = (data: Data, count: number): Data => {
	if (count >= data.series.length) return data;

	return {
		...data,
		series: data.series.slice(0, count),
		values: data.values.slice(0, count),
		formats: data.formats.slice(0, count),
		more: { names: data.series.slice(count).map((one) => one.name), values: data.values.slice(count), formats: data.formats.slice(count) },
	};
};

/** The largest value of those columns, for a size by area. */
export const largestMore = (data: Data): number => (data.more?.values ?? []).flat().reduce<number>((most, value) => Math.max(most, Math.abs(value ?? 0)), 0);

/** The lines of the tooltip, then a line per column after the series, each with its name. */
export const withMore = (data: Data, row: number, lines: TipLine[]): TipLine[] => {
	const more = data.more;
	if (!more) return lines;

	const named = lines.map((line) => ({ ...line, name: line.name || data.series[0]?.name || "" }));
	const added = more.values.flatMap((values, column) => (values[row] == null ? [] : [{ name: more.names[column], value: written(values[row] ?? 0, more.formats[column]) }]));
	return [...named, ...added];
};

/** Whether a number of those columns that the shapes ask for has no room, where the lollipop of its value shows. */
export const omitsMore = (scene: Scene): boolean => {
	const shown = new Set(scene.marks.flatMap((mark) => (mark.kind !== "text" && mark.opacity > 0 && mark.source ? [`${mark.source.series}|${mark.source.row}`] : [])));
	return scene.marks.some((mark) => mark.kind === "text" && mark.key.startsWith("more") && !mark.opacity && shown.has(`${mark.source?.series}|${mark.source?.row}`));
};
