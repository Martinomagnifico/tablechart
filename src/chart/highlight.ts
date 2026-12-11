// Which series stand out (`data-chart-highlight` on the figure, or `data-kind="focus"` on a header): the others are fainter.
import { noteColumns, readSeriesFromHeads } from "./source/read-table";
import { tableOf } from "./shared/table";
import { type Config, LIBRARY_NAME } from "./config";
import type { Series } from "./public-types";

/** A name as it is written, a number, or a JSON list of these. */
export const askedOf = (text: string): string[] => {
	const trimmed = text.trim();
	if (!trimmed) return [];
	if (!trimmed.startsWith("[")) return [trimmed];

	try {
		const list: unknown = JSON.parse(trimmed);
		if (Array.isArray(list)) return list.map((one) => String(one).trim());
	} catch {
		// Not a list, so the warning below says what it is.
	}

	return [trimmed];
};

/** The series of `asked`: by the name in the header, else by its translation key, else by its number, from 1; -1 if there is none. */
export const seriesOf = (asked: string, series: { name: string; key: string | null }[]): number => {
	const named = series.findIndex(({ name }) => name === asked);
	if (named >= 0) return named;
	const keyed = series.findIndex(({ key }) => key === asked);
	if (keyed >= 0) return keyed;
	const number = /^\d+$/.test(asked) ? Number(asked) : 0;
	return number >= 1 && number <= series.length ? number - 1 : -1;
};

const headSeriesCount = (figure: HTMLElement): number => {
	const table = tableOf(figure);
	const firstRow = table?.tBodies[0]?.rows[0];
	if (!firstRow) return 1;
	const notes = noteColumns(figure).length;
	let tds = 0;
	for (let child = firstRow.firstElementChild; child; child = child.nextElementSibling) {
		if (child.tagName === "TD") tds++;
	}
	return Math.max(1, tds - notes);
};

/** The series that stand out, or the groups of a chart with colours by group, as the figure and its table say now; the attribute wins. */
export const highlightOf = (figure: HTMLElement, config: Config, groups?: Series[]): ReadonlySet<number> => {
	const series = groups ?? readSeriesFromHeads(figure, headSeriesCount(figure), config.langattribute).filter((one) => !one.group);
	const text = figure.getAttribute("data-chart-highlight");
	if (text === null) return new Set(series.flatMap((one, index) => (one.focus ? [index] : [])));

	const asked = askedOf(text);
	const missing = asked.filter((one) => seriesOf(one, series) < 0);
	if (missing.length) console.warn(`[${LIBRARY_NAME}] data-chart-highlight: there is no series "${missing.join('", "')}".`, figure);
	return new Set(asked.map((one) => seriesOf(one, series)).filter((one) => one >= 0));
};

/** The series that are fainter: all others, as long as one that stands out is on. */
export const mutedBy = (highlighted: ReadonlySet<number>, off: ReadonlySet<number>, count: number): ReadonlySet<number> => {
	if (![...highlighted].some((series) => !off.has(series))) return new Set();
	return new Set(Array.from({ length: count }, (_one, series) => series).filter((series) => !highlighted.has(series)));
};

const nameOf = (series: number): string => `--_muted-${series + 1}`;

/** On the figure, for the colours of every mark and of what is measured. */
export const markMuted = (figure: HTMLElement, muted: ReadonlySet<number>, count: number): void => {
	for (let series = 0; series < count; series++) {
		if (muted.has(series)) figure.style.setProperty(nameOf(series), "1");
		else figure.style.removeProperty(nameOf(series));
	}
};

export const isMuted = (figure: HTMLElement, series: number): boolean => figure.style.getPropertyValue(nameOf(series)) === "1";
