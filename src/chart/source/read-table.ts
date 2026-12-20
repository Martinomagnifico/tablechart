import { debug } from "../shared/debug";
import { LIBRARY_NAME } from "../config";
import type { Cell, Row, Series } from "../public-types";
import { tableOf, tdCount } from "../shared/table";
import { plainNumber } from "./plain-number";

const EMPTY_CLASSES: string[] = [];
const NUMBER_PATTERN = /^(.*?)(-?\d+(?:[.,]\d+)?)(.*)$/;

/** Fast-path check for plain ASCII decimal numbers (`-?\d+(?:\.\d+)?`) to avoid regex allocations on large tables. */
export const isPlainNumber = (raw: string): boolean => {
	const length = raw.length;
	if (!length) return false;
	let index = raw.charCodeAt(0) === 45 ? 1 : 0;
	if (index >= length) return false;

	let digits = false;
	let seenDot = false;
	for (; index < length; index++) {
		const code = raw.charCodeAt(index);
		if (code >= 48 && code <= 57) {
			digits = true;
		} else if (code === 46 && !seenDot && digits && index + 1 < length) {
			seenDot = true;
			digits = false;
		} else {
			return false;
		}
	}
	return digits;
};

// "71.8%" is 71.8 with its unit; a cell with no number, such as "n/a", is missing rather than zero.
export const parseCellText = (raw: string): Cell => {
	if (isPlainNumber(raw)) {
		return { raw, number: raw, prefix: "", suffix: "", missing: false, value: Number(raw) };
	}

	const parts = NUMBER_PATTERN.exec(plainNumber(raw));
	return {
		raw,
		number: parts?.[2] ?? "",
		prefix: parts?.[1] ?? "",
		suffix: parts?.[3] ?? "",
		missing: !parts,
		value: parts ? Number.parseFloat(parts[2].replace(",", ".")) : 0,
	};
};

const readCell = (td: Element | null): Cell => parseCellText((td?.textContent || "").trim());

/** The columns, counted among the cells of a row, whose header has `data-note`: their cells are notes, not values. */
export const noteColumns = (figure: HTMLElement): number[] =>
	Array.from(tableOf(figure)?.querySelector("thead tr:last-child")?.children ?? [])
		.slice(1)
		.flatMap((head, index) => (head.hasAttribute("data-note") ? [index] : []));

/** How many values the first row of the table has: its cells without the notes, at least one. */
export const firstRowValues = (figure: HTMLElement): number =>
	Math.max(1, tdCount(tableOf(figure)?.tBodies[0]?.rows[0]) - noteColumns(figure).length);

/** The note of a row, as the table has it now, also after a translation: its cell, or null. */
export const noteCell = (figure: HTMLElement, index: number): HTMLTableCellElement | null => {
	const columns = noteColumns(figure);
	const tds = tableOf(figure)?.querySelectorAll("tbody tr")[index]?.querySelectorAll("td") ?? [];
	const cell = columns.map((column) => tds[column]).find((td) => td?.textContent?.trim());
	return cell ?? null;
};

/** Every cell after the label is a value, one per series; the row's own value is its first. A note column is not. */
export const readTable = (figure: HTMLElement, langattribute: string | false = "data-i18n"): Row[] => {
	const table = tableOf(figure);
	if (!table) return [];

	const notes = noteColumns(figure);
	const noteSet = notes.length ? new Set(notes) : null;
	const rows: Row[] = [];
	let slot = 0;

	for (let bodyIndex = 0; bodyIndex < table.tBodies.length; bodyIndex++) {
		const trs = table.tBodies[bodyIndex].rows;

		for (let rowIndex = 0; rowIndex < trs.length; rowIndex++) {
			const tr = trs[rowIndex];
			let th: Element | null = null;
			let firstTd: Element | null = null;
			let noteEl: Element | null = null;
			const cells: Cell[] = [];
			let tdIndex = 0;

			for (let child = tr.firstElementChild; child; child = child.nextElementSibling) {
				const tag = child.tagName;
				if (tag === "TH") {
					if (!th) th = child;
				} else if (tag === "TD") {
					if (!firstTd) firstTd = child;
					if (noteSet?.has(tdIndex)) {
						if (!noteEl && child.textContent?.trim()) noteEl = child;
					} else {
						cells.push(readCell(child));
					}
					tdIndex++;
				}
			}

			if (!cells.length) cells.push(readCell(null));

			const trHasAttrs = tr.hasAttributes();
			const isTotal = trHasAttrs && tr.getAttribute("data-kind") === "total";
			const thHasAttrs = th !== null && th.hasAttributes();
			const firstCell = cells[0];

			rows.push({
				raw: firstCell.raw,
				number: firstCell.number,
				prefix: firstCell.prefix,
				suffix: firstCell.suffix,
				missing: firstCell.missing,
				value: firstCell.value,
				label: (th?.textContent || "").trim(),
				note: noteEl ? noteEl.textContent!.trim() : null,
				noteKey: (langattribute && noteEl?.getAttribute(langattribute)) || null,
				short: thHasAttrs ? th!.getAttribute("data-short") || null : null,
				pinned: trHasAttrs && tr.getAttribute("data-value") === "show",
				key: (langattribute && thHasAttrs && th!.getAttribute(langattribute)) || null,
				cells,
				classes: tr.className ? Array.from(tr.classList) : EMPTY_CLASSES,
				isTotal,
				sums: isTotal && !!firstTd && (firstTd.hasAttribute("data-chart-total") || firstTd.textContent?.trim() === "{total}"),
				slot: slot++,
			});
		}
	}

	return rows;
};

const seriesHeads = (figure: HTMLElement): Element[] =>
	Array.from(tableOf(figure)?.querySelector("thead tr:last-child")?.children ?? []).slice(1).filter((head) => !head.hasAttribute("data-note"));

const lineOf = (value: string | null | undefined): "dashed" | "dotted" | "dash-dot" | null =>
	value === "dashed" || value === "dotted" || value === "dash-dot" ? value : null;

const sideOf = (value: string | null | undefined): "left" | "middle" | "right" => (value === "left" || value === "middle" ? value : "right");

/** The first `count` series, from their headers; a header without cells under it is no series. */
export const readSeriesFromHeads = (figure: HTMLElement, count: number, langattribute: string | false = "data-i18n"): Series[] => {
	const heads = seriesHeads(figure);

	return Array.from({ length: Math.max(1, count) }, (_, index) => {
		const head = heads[index];

		return {
			name: (head?.textContent || "").trim(),
			key: (langattribute && head?.getAttribute(langattribute)) || null,
			focus: head?.getAttribute("data-kind") === "focus",
			marker: head?.getAttribute("data-marker") ?? null,
			pattern: head?.getAttribute("data-pattern") ?? null,
			line: lineOf(head?.getAttribute("data-line")),
			group: !!head?.hasAttribute("data-group"),
			chart: head?.getAttribute("data-chart") === "line" ? "line" : null,
			axis: head?.getAttribute("data-axis") === "right" ? "right" : "left",
			side: sideOf(head?.getAttribute("data-side")),
		};
	});
};

export const readSeries = (figure: HTMLElement, rows: Row[], langattribute: string | false = "data-i18n"): Series[] => {
	let widest = 1;
	for (let index = 0; index < rows.length; index++) {
		const length = rows[index].cells.length;
		if (length > widest) widest = length;
	}
	return readSeriesFromHeads(figure, widest, langattribute);
};

/** Writes translation keys such as `harvest-row1` onto a figure with `data-chart-keys`; a duplicate prefix gets a number. */
export const assignKeys = (figures: HTMLElement[], langattribute: string | false): void => {
	if (!langattribute) return;
	const used = new Map<string, number>();

	for (const figure of figures) {
		let prefix = figure.getAttribute("data-chart-keys") || null;
		if (!prefix) continue;

		if (used.has(prefix)) {
			const count = (used.get(prefix) as number) + 1;
			used.set(prefix, count);

			console.warn(
				`[${LIBRARY_NAME}] Two charts have data-chart-keys="${prefix}", so this one uses "${prefix}-${count}" to keep their translations apart.`
			);

			prefix = `${prefix}-${count}`;
		} else {
			used.set(prefix, 1);
		}

		tableOf(figure)?.querySelectorAll("tbody th").forEach((th, index) => {
			if (!th.getAttribute(langattribute))
				th.setAttribute(langattribute, `${prefix}-row${index + 1}`);
		});

		const heads = seriesHeads(figure);

		if (heads.length > 1)
			heads.forEach((head, index) => {
				if (!head.getAttribute(langattribute))
					head.setAttribute(langattribute, `${prefix}-col${index + 1}`);
			});

		// The cells of a group column name the groups: one key per group.
		heads.forEach((head, index) => {
			if (!head.hasAttribute("data-group")) return;
			const groups: string[] = [];

			tableOf(figure)?.querySelectorAll(`tbody tr > td:nth-of-type(${index + 1})`).forEach((td) => {
				const name = (td.textContent || "").trim();
				if (!groups.includes(name)) groups.push(name);
				if (!td.getAttribute(langattribute)) td.setAttribute(langattribute, `${prefix}-group${groups.indexOf(name) + 1}`);
			});
		});

		// A note has a key by its row, such as `harvest-note14`.
		const notes = noteColumns(figure);

		tableOf(figure)?.querySelectorAll("tbody tr").forEach((tr, row) => {
			const tds = tr.querySelectorAll("td");

			for (const column of notes) {
				const td = tds[column];
				if (td?.textContent?.trim() && !td.getAttribute(langattribute)) td.setAttribute(langattribute, `${prefix}-note${row + 1}`);
			}
		});

		debug?.log?.(
			`Keys for "${prefix}" written onto ${tableOf(figure)?.querySelectorAll("tbody th").length ?? 0} rows`
		);
	}
};
