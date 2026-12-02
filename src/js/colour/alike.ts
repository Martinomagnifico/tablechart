// Series whose colours look nearly the same, to everyone or to someone with a colour vision deficiency (WCAG 1.4.1).
import { LIBRARY_NAME } from "../config";
import { tableOf } from "../shared/table";
import { paintOf } from "./colour";
import { contrastOf, WCAG } from "./core/methods";
import { BLACK, WHITE } from "./core/pick";
import { over, rgbOf, type Colour } from "./core/rgb";
import { distanceOf, VISIONS } from "./core/vision";

// Below this distance in OKLab, two colours look nearly the same.
const ALIKE = 0.07;

const VISION_NAMES: Record<string, string> = {
	"": "",
	deuteranopia: ", with deuteranopia (red and green)",
	protanopia: ", with protanopia (red and green)",
	tritanopia: ", with tritanopia (blue and yellow)",
};


export interface Group {
	name: string;
	colour: Colour;
	pattern: string;
	patterned: boolean;
}

// ---------------------------------------------------------------------------------------------------------------------------------

// The colour, name and pattern of each series, or of each slice of a donut or pie.
const groupsOf = (figure: HTMLElement, svg: SVGSVGElement): Group[] => {
	const patterns = JSON.parse(figure.getAttribute("data-patterns") ?? "[]") as string[];
	const heads = Array.from(tableOf(figure)?.querySelectorAll("thead tr:first-child > *") ?? []).map((cell) => (cell.textContent ?? "").trim());
	const rows = Array.from(tableOf(figure)?.querySelectorAll("tbody tr > :first-child") ?? []).map((cell) => (cell.textContent ?? "").trim());
	const groups = new Map<number, Group>();

	for (const mark of svg.querySelectorAll<SVGElement>(":is(.tablechart-bar, .tablechart-piece):not(g, [data-muted]), circle.tablechart-slice")) {
		const slice = mark.classList.contains("tablechart-slice");
		const place = Number(mark.getAttribute(slice ? "data-slice" : "data-series") ?? 1) - 1;

		if (place < 0 || groups.has(place)) continue;

		const name = slice ? rows[place] : heads[place + 1];
		const patterned = (mark.style.getPropertyValue(slice ? "stroke" : "fill") || "").startsWith("url");
		groups.set(place, { name: name ?? "", colour: rgbOf(paintOf(mark)), pattern: patterns[place] ?? "none", patterned });
	}

	return [...groups.values()];
};

// The contrast of the lines of a pattern with its colour, and the strength it needs for 3:1.
const patternContrast = (colour: Colour, opacity: number): { contrast: number; needed: number } => {
	const ink = contrastOf(WCAG, WHITE, colour) >= contrastOf(WCAG, BLACK, colour) ? WHITE : BLACK;
	const at = (strength: number) => contrastOf(WCAG, over([...ink, strength], colour), colour);

	let needed = 1;
	for (let strength = 0.05; strength <= 1; strength += 0.05) {
		if (at(strength) >= 3) {
			needed = Math.round(strength * 100) / 100;
			break;
		}
	}

	return { contrast: at(opacity), needed };
};

// ---------------------------------------------------------------------------------------------------------------------------------

// More pairs than this only make the warning long; the first ones show what is the matter.
const LISTED = 5;

const listed = (pairs: string[]): string =>
	pairs.length > LISTED ? `${pairs.slice(0, LISTED).join("; ")}, and ${pairs.length - LISTED} more pairs` : pairs.join("; ");

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Warns, in one message per chart, about series whose colours look nearly the same, to everyone or with a colour vision
 * deficiency, unless different patterns with enough contrast tell them apart. Lines have markers and dashes, and the columns of a
 * waterfall their direction, so those are left out.
 */
export const checkAlike = (figure: HTMLElement): void => {
	const svg = figure.querySelector("svg");
	if (!svg || figure.dataset.chart === "waterfall") return;
	warnAlike(figure, groupsOf(figure, svg));
};

/** The warning about series that look nearly the same, for the colours, names and patterns of `groups`. */
export const warnAlike = (figure: HTMLElement, groups: Group[]): void => {
	const opacity = Number.parseFloat(getComputedStyle(figure).getPropertyValue("--tablechart-pattern-opacity")) || 0.2;

	// Pairs without different patterns, and pairs whose patterns are too faint, with the strength they need.
	const plain: string[] = [];
	const faint: string[] = [];
	let weakest = 3;
	let needed = 0;

	for (const [index, first] of groups.entries()) {
		for (const second of groups.slice(index + 1)) {
			const vision = Object.keys(VISIONS).find((one) => distanceOf(first.colour, second.colour, one) < ALIKE);
			if (vision === undefined) continue;

			const pair = `"${first.name}" and "${second.name}"${VISION_NAMES[vision]}`;
			const different = first.patterned && second.patterned && first.pattern !== second.pattern;

			if (!different) {
				plain.push(pair);
				continue;
			}

			// Different patterns tell them apart only with enough contrast with their colours.
			const patterns = [first, second].map((group) => patternContrast(group.colour, opacity));
			const contrast = Math.min(...patterns.map((one) => one.contrast));
			if (contrast >= 3) continue;

			faint.push(pair);
			weakest = Math.min(weakest, contrast);
			needed = Math.max(needed, ...patterns.map((one) => one.needed));
		}
	}

	if (!plain.length && !faint.length) return;

	const lines = [`[${LIBRARY_NAME}] Some series look nearly the same.`];
	if (plain.length) lines.push(`${listed(plain)}. Different patterns tell them apart: data-chart-patterns, with the patterns script.`);

	if (faint.length)
		lines.push(
			`${listed(faint)}. Their patterns have a contrast of ${weakest.toFixed(2)}:1 with their colour. Telling them apart by pattern needs 3:1 (WCAG 1.4.11): --tablechart-pattern-opacity of at least ${needed}.`
		);

	console.warn(lines.join("\n"), figure);
};
