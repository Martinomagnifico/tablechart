import { LIBRARY_NAME, SHOWN_CLASS } from "../config";
import { markOf, paintOf, surfaceOf } from "./colour";
import { APCA, methodOf } from "./core/methods";
import { css, over, resolve, rgbOf } from "./core/rgb";
import { tableOf } from "../shared/table";

// How each method writes a contrast in a warning. A line, slice or bar needs 3:1 with the background (WCAG 1.4.11), or Lc 30 with
// APCA; text needs 4.5:1 (WCAG 1.4.3), or Lc 60 as APCA asks of labels, and less if it is large. Parts next to each other are kept
// apart by a gap in the background colour, so each one is checked against the background only.
const WORDS_WCAG = {
	// Two decimals, so 2.98 does not read as 3.0.
	show: (contrast: number) => `${(Math.floor(contrast * 100) / 100).toFixed(2)}:1`,
	need: (needed: number, _measured: number) => `${needed}:1`,
	partRule: "WCAG 1.4.11",
	textRule: "WCAG 1.4.3",
};

const WORDS_APCA = {
	// Negative for light on dark, as APCA asks. Cut towards zero, so -59.6 does not read as -60.
	show: (contrast: number) => `Lc ${Math.trunc(contrast)}`,
	need: (needed: number, measured: number) => `Lc ${measured < 0 ? -needed : needed}`,
	partRule: "APCA",
	textRule: "APCA",
};

/** The method of a chart, with the words for its warnings. */
export const methodWithWords = (figure: HTMLElement) => {
	const method = methodOf(figure);
	return { ...method, ...(method === APCA ? WORDS_APCA : WORDS_WCAG) };
};

/** Warns about each line, slice or bar that does not stand out enough from the background. Faint parts that are out of focus are left out. */
export const checkContrast = (figure: HTMLElement): void => {
	const surface = surfaceOf(figure);
	const method = methodWithWords(figure);

	// The names of the value columns, from the header row; a chart with one value column needs none.
	const names = Array.from(tableOf(figure)?.querySelectorAll("thead tr:first-child > *") ?? []).map((cell) => (cell.textContent ?? "").trim());
	const rows = Array.from(tableOf(figure)?.querySelectorAll("tbody tr > :first-child") ?? []).map((cell) => (cell.textContent ?? "").trim());

	const parts: [string, string, (element: Element) => string][] = [
		[".tablechart-series", "Line", (element) => getComputedStyle(element).stroke],
		[".tablechart-slice", "Slice", paintOf],
		[".tablechart-bar, .tablechart-piece", "Bar", paintOf],
	];

	// One message per kind, column and colour, with the rows that have that colour if not all of them do.
	const found = new Map<string, { kind: string; column: string; rows: Set<string>; all: number; contrast: number; bordered: boolean }>();

	for (const [selector, kind, paint] of parts) {
		const elements = Array.from(figure.querySelectorAll(`:is(${selector}):not([data-muted])`));

		for (const element of elements) {
			// A mark with a border is seen by its border, which may be your own colour.
			const border = element.hasAttribute("data-border") && getComputedStyle(element).getPropertyValue("--_border").trim();
			const seen = border ? css(resolve(figure, border)) : paint(element);

			// A see-through colour is what it makes on the background.
			const color = over(rgbOf(seen), surface);
			const contrast = method.measure(color, surface);
			if (Math.abs(contrast) >= method.part) continue;
			const seriesAttribute = element.getAttribute("data-series");
			const row = rows[Number(element.getAttribute("data-row") ?? 0) - 1] ?? "";
			const column = kind === "Slice" ? "" : seriesAttribute ? names[Number(seriesAttribute)] : "";
			const key = `${kind}|${column}|${seen}`;
			const entry = found.get(key) ?? { kind, column, rows: new Set(), all: 0, contrast, bordered: !!border };
			entry.rows.add(row);
			entry.all = elements.filter((other) => other.getAttribute("data-series") === seriesAttribute).length;
			found.set(key, entry);
		}
	}

	for (const { kind, column, rows: hit, all, contrast, bordered } of found.values()) {
		const named = Array.from(hit).filter(Boolean).map((row) => `"${row}"`);
		const list = named.join(", ");
		const several = named.length > 1;

		// A line or a whole column has one colour; rows with a colour of their own are named.
		const what =
			kind === "Line"
				? column ? `Line "${column}" has` : "The line has"
				: kind === "Slice"
					? `${several ? "Slices" : "Slice"} ${list} ${several ? "have" : "has"}`
					: hit.size >= all || !list
						? `The bars${column ? ` of column "${column}"` : ""} have`
						: `${several ? "Bars" : "Bar"} ${list}${column ? ` in column "${column}"` : ""} ${several ? "have" : "has"}`;

		console.warn(
			`[${LIBRARY_NAME}] ${what} ${bordered ? "a border with " : ""}a contrast of ${method.show(contrast)} with the background. It needs at least ${method.need(method.part, contrast)} (${method.partRule}).`,
			figure
		);
	}
};

// Text in a chart with the background behind it. A badge can have a background of its own, so it is left out.
const TEXT_ON_SURFACE = ".tablechart-name, .tablechart-value:not([data-place='inside'], [data-place='middle'], [data-over]), .tablechart-categories span, .tablechart-centre, .tablechart-tick, .tablechart-quadrant-name, figcaption b, figcaption span";

/** Warns about text that does not stand out enough: a number inside a bar from that bar, other text from the background, once the chart is built. */
export const checkTextContrast = (figure: HTMLElement): void => {
	let tries = 0;

	const run = () => {
		// Text hidden by the page's own CSS, such as with `display: none`, has no boxes and is left out.
		const values = Array.from(figure.querySelectorAll<HTMLElement>(".tablechart-value:is([data-place='inside'], [data-place='middle'], [data-over])")).filter(
			(value) => !value.hasAttribute("data-left-out") && !value.hidden && value.getClientRects().length
		);

		// Other text in a chart is on the background, such as the name next to a line.
		const onSurface = Array.from(figure.querySelectorAll<HTMLElement>(TEXT_ON_SURFACE)).filter(
			// A faint name of a line that is out of focus is left out, as its line is.
			(text) => !text.hasAttribute("data-left-out") && !text.hidden && text.getClientRects().length && text.style.getPropertyValue("--m") !== "1" && (text.textContent ?? "").trim() && getComputedStyle(text).visibility !== "hidden"
		);

		// Text that is still fading in, such as on a slide that is not in view, is measured again a bit later.
		if ([...values, ...onSurface].some((text) => rgbOf(getComputedStyle(text).color)[3] === 0 && tries < 20)) {
			tries++;
			setTimeout(later, 500);
			return;
		}

		const rows = Array.from(tableOf(figure)?.querySelectorAll("tbody tr > :first-child") ?? []).map((cell) => (cell.textContent ?? "").trim());
		const method = methodWithWords(figure);
		const shape = figure.dataset.chart === "bar" ? "bar" : "column";
		const found = new Map<string, { what: string; names: string[]; contrast: number; needed: number }>();

		for (const value of values) {
			const mark = markOf(figure, value);
			if (!mark) continue;
			const style = getComputedStyle(value);
			const fill = paintOf(mark);
			const contrast = method.measure(rgbOf(style.color), rgbOf(fill));
			const size = Number.parseFloat(style.fontSize);
			const needed = method.isLarge(size, Number(style.fontWeight)) ? method.large : method.text;
			if (Math.abs(contrast) >= needed) continue;
			const what = mark.classList.contains("tablechart-slice") ? "slice" : mark.classList.contains("tablechart-piece") ? `${shape} part` : shape;
			const key = `${style.color}|${fill}`;
			const entry = found.get(key) ?? { what, names: [], contrast, needed };
			entry.names.push(`"${rows[Number(value.dataset.row) - 1] ?? ""}" ("${value.textContent?.trim()}")`);
			found.set(key, entry);
		}

		const surface = surfaceOf(figure);
		const faint = new Map<string, { names: string[]; contrast: number; needed: number }>();

		for (const text of onSurface) {
			const style = getComputedStyle(text);
			const contrast = method.measure(over(rgbOf(style.color), surface), surface);
			const size = Number.parseFloat(style.fontSize);
			const needed = method.isLarge(size, Number(style.fontWeight)) ? method.large : method.text;
			if (Math.abs(contrast) >= needed) continue;
			const entry = faint.get(style.color) ?? { names: [], contrast, needed };
			entry.names.push(`"${text.textContent?.trim()}"`);
			faint.set(style.color, entry);
		}

		for (const { names, contrast, needed } of faint.values())
			console.warn(
				`[${LIBRARY_NAME}] The text ${names.join(", ")} has a contrast of ${method.show(contrast)} with the background. Text needs at least ${method.need(needed, contrast)} (${method.textRule}).`,
				figure
			);

		for (const { what, names, contrast, needed } of found.values()) {
			const several = names.length > 1;

			console.warn(
				`[${LIBRARY_NAME}] The text inside the ${what}${several ? "s" : ""} of ${names.join(", ")} has a contrast of ${method.show(contrast)} with ${several ? "those" : "that"} ${what}${several ? "s" : ""}. Text needs at least ${method.need(needed, contrast)} (${method.textRule}).`,
				figure
			);
		}
	};

	// The numbers get their colour as the chart builds, so this waits until it is shown and every transition has ended.
	const later = () =>
		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				const running = figure.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined));
				void Promise.all(running).then(run);
			})
		);

	if (figure.classList.contains(SHOWN_CLASS)) return void later();

	const watch = new MutationObserver(() => {
		if (!figure.classList.contains(SHOWN_CLASS)) return;
		watch.disconnect();
		later();
	});

	watch.observe(figure, { attributes: true, attributeFilter: ["class"] });
};
