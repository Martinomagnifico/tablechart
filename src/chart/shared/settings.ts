// Settings read from a figure: its CSS lengths and its on or off attributes.
import { VIEWBOX_WIDTH } from "../config";
import type { Config } from "../config";
import { ceilingOf } from "./ceiling";
import type { Motion, Shape } from "../public-types";

/** A CSS variable of an element, or of a style already read, without spaces; "" if it is not set. */
export const cssVar = (from: Element | CSSStyleDeclaration, name: string): string =>
	(from instanceof Element ? getComputedStyle(from) : from).getPropertyValue(name).trim();

export const cssLength = (figure: HTMLElement, unit: number, name: string, fallback: string) => {
	const style = getComputedStyle(figure);
	const raw = cssVar(style, name) || fallback;
	const match = raw.match(/^(\d+(?:\.\d+)?)(px|%|em|rem)$/);
	if (!match) return null;
	const amount = Number(match[1]);
	if (match[2] === "%") return (amount / 100) * VIEWBOX_WIDTH;

	const size =
		match[2] === "em"
			? Number.parseFloat(style.fontSize)
			: match[2] === "rem"
				? Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
				: 1;

	return amount * size * unit;
};

const PRINT_UNITS: Record<string, number> = { px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, pt: 96 / 72 };

/** `--tablechart-print-width` in pixels; null if it is not set, or if the chart fits in a figure with a height. */
export const printWidthOf = (figure: HTMLElement): number | null => {
	if (figure.hasAttribute("data-chart-fit")) return null;

	const style = getComputedStyle(figure);
	const match = cssVar(style, "--tablechart-print-width").match(/^(\d+(?:\.\d+)?)(px|em|rem|mm|cm|in|pt)$/);
	if (!match) return null;
	const amount = Number(match[1]);
	if (amount <= 0) return null;

	const unit = match[2];
	const size =
		unit === "em"
			? Number.parseFloat(style.fontSize)
			: unit === "rem"
				? Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
				: PRINT_UNITS[unit];

	return Math.round(amount * size);
};

// Without a set minimum height: 200px, or 35vw on a narrow window, as in the CSS.
const plainLeast = (): string => `${Math.round(Math.min(200, window.innerWidth * 0.35))}px`;

/** The least and the most a chart may be high; `--tablechart-height` is both. A ceiling from `fitIn` wins over the minimum. */
export const heightRange = (figure: HTMLElement, unit: number): [number, number] => {
	const fixed = cssLength(figure, unit, "--tablechart-height", "none");
	if (fixed !== null) return [fixed, fixed];

	const least = cssLength(figure, unit, "--tablechart-min-height", plainLeast()) ?? 0;
	const most = cssLength(figure, unit, "--tablechart-max-height", "none") ?? Number.POSITIVE_INFINITY;
	const ceiling = ceilingOf(figure);
	if (ceiling === undefined) return [least, most];

	const top = Math.min(most, ceiling * unit);
	return [Math.min(least, top), top];
};

/** A corner of a column, bar or slice: its own variable, or else the one for all of them. */
export const cornerOf = (figure: HTMLElement, unit: number, name: string): number =>
	cssLength(figure, unit, getComputedStyle(figure).getPropertyValue(name).trim() ? name : "--tablechart-corner-radius", "0px") ?? 0;

/** A figure's own `data-chart-…`, on unless it says `false`, or else the option. */
export const turnedOn = (figure: HTMLElement, name: string, option: boolean | string): boolean => {
	const own = figure.getAttribute(name);
	return own === null ? !!option : own !== "false";
};

const SHAPES: readonly Shape[] = ["straight", "step", "smooth"];

/** A figure's own `data-chart-shape`, or else the option. */
export const shapeOf = (figure: HTMLElement, config: Config): Shape => {
	const asked = figure.dataset.chartShape as Shape | undefined;
	if (asked && SHAPES.includes(asked)) return asked;
	return SHAPES.includes(config.shape) ? config.shape : "straight";
};

/** The animation mode of a figure: its `data-chart-animate` attribute, or the `animate` option. */
export const motionOf = (figure: HTMLElement, config: Config): boolean | Motion => {
	const asked = figure.getAttribute("data-chart-animate");
	if (asked === "false") return false;
	if (asked === "grow" || asked === "sweep" || asked === "changes") return asked;
	return config.animate;
};

/** Whether a chart animates at all: `data-chart-animate="false"`, or `animate: false`, turns it off. */
export const animated = (figure: HTMLElement, config: Config): boolean =>
	Boolean(config.animate) && figure.getAttribute("data-chart-animate") !== "false";

/** Whether a chart builds with animation when it enters view: off with `changes`, or without animation. */
export const buildsAnimated = (figure: HTMLElement, config: Config): boolean =>
	animated(figure, config) && motionOf(figure, config) !== "changes";
