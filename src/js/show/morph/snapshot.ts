// Where every mark and number of a chart is, so after a legend toggle they can move from there.
import { REFERENCE_CONNECTOR_CLASS } from "../../annotations/connectors";
import { TICK_CLASS, VALUE_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { type BadgeRect, badgeRects } from "./badges";
import { collapsesOf, pathsOf } from "./collapses";

export type Box = [number, number, number, number];

// How a mark that is still moving looks now: its transform, its clip and its opacity, so the next move starts from there.
export interface Look {
	transform: string | null;
	clip: string | null;
	opacity: number;
}

export interface Mark {
	element: Element;
	box: Box | null;

	/** Its box without any move, as a copy of it starts. */
	own: Box | null;
	path: string | null;
	look: Look | null;
}

export interface Text {
	element: HTMLElement;
	left: string;
	top: string;

	// For a number that is still moving: its middle on the screen and its opacity now.
	centre: [number, number] | null;
	opacity: number | null;

	// Its text size, which a copy keeps while it fades: the numbers that stay can get larger, such as in wider columns.
	size: string;
}

// Where the drawing and the plot were on the screen, and how large a unit of the drawing was.
export interface Frame {
	svg: DOMRect;
	plot: DOMRect;
	scaleX: number;
	scaleY: number;
}

export interface Snapshot {
	marks: Map<string, Mark[]>;
	texts: Map<string, Text>;

	// Where each name under or beside the chart was on the screen, by its row.
	names: DOMRect[];

	/** The names themselves, so one that is no longer shown can fade out. */
	nameElements: HTMLElement[];

	/** The place in the table of the row of each name, so a name matches its row when rows of a group have left the chart. */
	nameRows: number[];

	/** Where the badge of each annotation was on the screen, or null. */
	badges: (BadgeRect | null)[];
	frame: Frame;

	/** Where the figure was on the screen, so a page that scrolls before the new drawing is shown does not count as a move. */
	figure: [number, number];

	/** In a stack, the places of the series that are off, by their run, as they are now. */
	collapses: Map<string, string>;
}

// ---------------------------------------------------------------------------------------------------------------------------------

const SHAPES = "rect, circle, polygon, path, line";

/** A mark by its class, kind, row, series and side, so the same mark is found again in the new drawing. */
// The row of a mark or number is its place in the table, if rows of a group that is off have left the chart.
const rowOrAttribute = (element: Element, name: string): string =>
	(name === "row" && element.getAttribute("data-table-row")) || element.getAttribute(`data-${name}`) || "";

export const markKey = (element: Element): string => {
	// A mark without a class of its own, such as the path of an area, is known by its group, which has the class and the series.
	const own = element.getAttribute("class") ? element : (element.parentElement?.closest("g[class]:not([class$='-fill'])") ?? element);
	const parts = ["kind", "row", "series", "side"].map((name) => rowOrAttribute(own, name));
	return [own.classList[0], ...parts].join("|");
};

// A number along an axis by its side and value, so it moves only along its own axis.
export const textKey = (element: HTMLElement): string => {
	if (element.classList.contains(TICK_CLASS)) return `tick|${element.dataset.place}|${element.dataset.value}`;
	return [element.dataset.kind, rowOrAttribute(element, "row"), element.dataset.series].join("|");
};

const visible = (element: HTMLElement): boolean => element.dataset.place !== "none" && !element.hasAttribute("data-left-out");

// The marks of the drawing, not the shapes inside a mask or clip, nor the copies that fade out.
export const marksOf = (state: ChartState): Element[] => {
	const shapes = Array.from(state.svg.querySelectorAll(SHAPES));
	// A connector follows its line and label on each frame, so it is not one of the marks that move.
	return shapes.filter((element) => !element.closest("defs, mask, clipPath, [data-ghost]") && !element.classList.contains(REFERENCE_CONNECTOR_CLASS));
};

export const textsOf = (state: ChartState): HTMLElement[] => {
	const texts = Array.from(state.plot.querySelectorAll<HTMLElement>(`.${VALUE_CLASS}, .${TICK_CLASS}`));
	return texts.filter(visible);
};

export const boxOf = (element: Element): Box | null => {
	try {
		const { x, y, width, height } = (element as SVGGraphicsElement).getBBox();
		return [x, y, width, height];
	} catch {
		return null;
	}
};

// Whether a mark or number is still moving or fading, or is a copy that fades out.
// A number that follows a part frame by frame has a `translate` of its own.
const moving = (element: Element): boolean =>
	!!element.closest("[data-ghost]") || element.getAnimations().length > 0 || !!(element as HTMLElement).style?.translate;

// The four sides of `inset(…)`, in units of the drawing: a percentage is of the box, a pixel is turned into units.
const insetOf = (clip: string, box: Box, frame: Frame): number[] => {
	const values = /^inset\(([^)]*)\)/.exec(clip)?.[1].split(" round")[0].trim().split(/\s+/) ?? [];

	// As in CSS: one value for all sides, two for top and bottom and the sides, three with the sides alike.
	const [top = "0", right = top, bottom = top, left = right] = values;

	return [top, right, bottom, left].map((value, side) => {
		const number = Number.parseFloat(value) || 0;
		const across = side % 2 === 1;
		if (value.endsWith("%")) return (number / 100) * box[across ? 2 : 3];
		return number / (across ? frame.scaleX : frame.scaleY);
	});
};

// Where a mark is on the screen now, with its transform and clip, in units of the drawing; and how it looks.
const lookOf = (element: Element, state: ChartState, frame: Frame): { box: Box; look: Look } => {
	// Its own box, without a border, taken through every transform it has now into units of the drawing.
	const own = boxOf(element) ?? [0, 0, 0, 0];
	const screen = (element as SVGGraphicsElement).getScreenCTM();
	const drawing = state.svg.getScreenCTM();
	const matrix = screen && drawing ? DOMMatrix.fromMatrix(drawing).inverse().multiply(DOMMatrix.fromMatrix(screen)) : new DOMMatrix();
	const from = matrix.transformPoint({ x: own[0], y: own[1] });
	const to = matrix.transformPoint({ x: own[0] + own[2], y: own[1] + own[3] });
	const box: Box = [Math.min(from.x, to.x), Math.min(from.y, to.y), Math.abs(to.x - from.x), Math.abs(to.y - from.y)];

	const style = getComputedStyle(element);
	// Only the clip of a move: the clip of a border, `url(…)`, is its own and cannot turn into a move.
	const clip = style.clipPath.startsWith("inset(") ? style.clipPath : null;
	const [top, right, bottom, left] = clip ? insetOf(clip, box, frame) : [0, 0, 0, 0];
	const shown: Box = [box[0] + left, box[1] + top, Math.max(box[2] - left - right, 0), Math.max(box[3] - top - bottom, 0)];

	// Only the transform of a move of its own, in units of the drawing: the build has its own origin.
	const moved = (element as SVGElement).style.transformBox === "view-box" && style.transform !== "none" ? style.transform : null;
	return { box: shown, look: { transform: moved, clip, opacity: Number.parseFloat(style.opacity) } };
};

export const frameOf = (state: ChartState): Frame => {
	const svg = state.svg.getBoundingClientRect();
	const view = state.svg.viewBox.baseVal;

	return {
		svg,
		plot: state.plot.getBoundingClientRect(),
		scaleX: svg.width / (view.width || 1),
		scaleY: svg.height / (view.height || 1),
	};
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Where every mark and number is, before the chart is rendered again. What is still moving is read as it is now, so a click in
 * the middle of a move goes on from there: a copy that still fades out counts too, if no mark of the new drawing has its place.
 */
export const snapshot = (state: ChartState): Snapshot => {
	const frame = frameOf(state);
	const marks = new Map<string, Mark[]>();
	const copies = Array.from(state.svg.querySelectorAll(SHAPES)).filter((element) => element.closest("[data-ghost]"));

	for (const element of [...marksOf(state), ...copies]) {
		const key = markKey(element);
		const copy = !!element.closest("[data-ghost]");
		if (copy && marks.has(key)) continue;

		const now = moving(element) ? lookOf(element, state, frame) : null;
		const list = marks.get(key) ?? [];
		list.push({ element, box: now?.box ?? boxOf(element), own: boxOf(element), path: element.getAttribute("d"), look: now?.look ?? null });
		marks.set(key, list);
	}

	const texts = new Map<string, Text>();
	const textCopies = Array.from(state.plot.querySelectorAll<HTMLElement>(`:is(.${VALUE_CLASS}, .${TICK_CLASS})[data-ghost]`));

	for (const element of [...textsOf(state), ...textCopies]) {
		const key = textKey(element);
		if (texts.has(key)) continue;

		// Where it is on the screen, also at rest: a number that goes from under its point to above it is anchored otherwise after
		// the toggle, so its old place in percent would start it with a jump.
		const rect = element.getBoundingClientRect();
		const centre: [number, number] | null = rect.width ? [rect.left + rect.width / 2, rect.top + rect.height / 2] : null;
		const opacity = moving(element) ? Number.parseFloat(getComputedStyle(element).opacity) : null;
		texts.set(key, { element, left: element.style.left, top: element.style.top, centre, opacity, size: getComputedStyle(element).fontSize });
	}

	const names = state.categories.map((name) => name.getBoundingClientRect());

	const figure = state.figure.getBoundingClientRect();
	return {
		marks,
		texts,
		names,
		nameElements: [...state.categories],
		nameRows: state.rows.map((row, index) => row.index ?? index),
		badges: badgeRects(state),
		frame,
		figure: [figure.left, figure.top],
		collapses: pathsOf(collapsesOf(state.svg)),
	};
};

// ---------------------------------------------------------------------------------------------------------------------------------

const moved = (rect: DOMRect, x: number, y: number): DOMRect => new DOMRect(rect.x + x, rect.y + y, rect.width, rect.height);

/**
 * If the page moved after the snapshot, such as Safari scrolling at a click, the places on the screen in it move along, so the
 * marks, numbers and labels start where they are now and not where the page was.
 */
export const followPage = (before: Snapshot, state: ChartState): Snapshot => {
	const now = state.figure.getBoundingClientRect();
	const [x, y] = [now.left - before.figure[0], now.top - before.figure[1]];
	if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) return before;

	const texts = new Map([...before.texts].map(([key, text]) => [key, { ...text, centre: text.centre && ([text.centre[0] + x, text.centre[1] + y] as [number, number]) }]));
	const badges = before.badges.map((badge) => badge && Object.assign(moved(badge, x, y), { joined: badge.joined, met: badge.met }));

	return {
		...before,
		texts,
		names: before.names.map((name) => moved(name, x, y)),
		badges,
		frame: { ...before.frame, svg: moved(before.frame.svg, x, y), plot: moved(before.frame.plot, x, y) },
		figure: [now.left, now.top],
	};
};
