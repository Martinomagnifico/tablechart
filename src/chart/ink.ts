// The colour of a number inside a bar, as in the published library: black, white or the value colours, by the contrast method of the chart.
import { adjusts, inkerOf, surfaceOf } from "./colour/colour";
import { contrastOf, methodOf } from "./colour/core/methods";
import { css, resolve, rgbOf } from "./colour/core/rgb";
import { towards } from "./colour/core/towards";
import { inkOf } from "./charts/common";
import { isMuted } from "./highlight";
import { fromOklab, toOklab } from "./oklab";
import type { OverInk } from "./scene";

/** The colour halfway from `text` to `ink`: that of the column if its lightness is between theirs, else their middle. */
export const throughOf = (text: number[], column: number[], ink: number[]): number[] => {
	const [from, between, to] = [text, column, ink].map((colour) => toOklab(colour));
	if ((from[0] - between[0]) * (to[0] - between[0]) < 0) return column;
	return fromOklab(from.map((value, channel) => (value + to[channel]) / 2));
};

/** The inside colours for a number of a line over the columns, with the colour each one passes on its way from the text colour. */
export const overInks = (layer: HTMLElement, inks: string[][], classes: string[][]): OverInk[][] => {
	const probe = document.createElement("div");
	probe.className = "tablechart-value";
	layer.append(probe);
	const text = resolve(probe, "currentColor").slice(0, 3);
	const measured = new Map<string, OverInk>();

	const found = inks.map((own, series) =>
		own.map((ink, row) => {
			const key = `${series}|${classes[row].join(" ")}`;
			if (!measured.has(key)) {
				probe.className = classes[row].join(" ");
				probe.setAttribute("style", inkOf(series));
				const column = resolve(probe, "var(--_color)").slice(0, 3);
				const colour = rgbOf(ink).slice(0, 3);
				measured.set(key, { ink: colour, through: throughOf(text, column, colour) });
			}
			return measured.get(key) as OverInk;
		})
	);

	probe.remove();
	return found;
};

/**
 * Per series and row, the colour of a number inside its bar; none if `data-autocontrast` leaves text colours out, so the CSS
 * chooses. A row with classes, which can give its bars their own colour, is measured with them; the others share one colour.
 */
export const insideInks = (figure: HTMLElement, layer: HTMLElement, count: number, classes: string[][]): string[][] => {
	if (!adjusts(figure, "textcolor")) return [];
	const ink = inkerOf(figure);
	const probe = document.createElement("span");
	layer.append(probe);

	let hasRowClasses = false;
	for (let row = 0; row < classes.length; row++) {
		if (classes[row].length) {
			hasRowClasses = true;
			break;
		}
	}

	const inks = Array.from({ length: count }, (_one, series) => {
		probe.setAttribute("style", inkOf(series));

		if (!hasRowClasses) {
			probe.className = "";
			return new Array<string>(classes.length).fill(ink(resolve(probe, "var(--_color)")));
		}

		const measured = new Map<string, string>();
		return classes.map((own) => {
			const key = own.length ? own.join(" ") : "";
			let found = measured.get(key);
			if (found === undefined) {
				probe.className = key;
				found = ink(resolve(probe, "var(--_color)"));
				measured.set(key, found);
			}
			return found;
		});
	});

	probe.remove();
	return inks;
};

/**
 * Per series, the colour of its name at the end of its line: the colour of the line, or, if that has too little contrast with
 * the background, a step towards the text colour, only as far as needed, as in the published library.
 */
export const endNameInks = (figure: HTMLElement, layer: HTMLElement, count: number): string[] => {
	if (!adjusts(figure, "textcolor")) return [];
	const method = methodOf(figure);
	const surface = surfaceOf(figure).slice(0, 3);
	const text = rgbOf(getComputedStyle(figure).color).slice(0, 3);
	const probe = document.createElement("span");
	layer.append(probe);

	const inks = Array.from({ length: count }, (_one, series) => {
		probe.setAttribute("style", inkOf(series));
		const own = resolve(probe, "var(--_color)").slice(0, 3);
		return !isMuted(figure, series) && contrastOf(method, own, surface) < method.goal ? css(towards(own, text, surface, method.goal, method)) : "";
	});

	probe.remove();
	return inks;
};
