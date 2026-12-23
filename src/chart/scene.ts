// The scene: every mark of a chart as plain numbers, in pixels of the plot. A layout makes it; a driver moves from one to the next.
import type { Shape } from "./draw/markers";
import type { Needs } from "./group/members";
import type { ScaleCut } from "./scale-cut";

interface Base {
	/** The same mark in the next scene has the same key, so it moves rather than comes and goes. */
	key: string;

	/** Classes, and a style that does not move, such as the colour of its series. */
	class: string;
	style: string;

	/** The row of the table, from 0, for a stagger. */
	row: number;

	/** The series and the row of the table that it shows, from 0, for `data-series` and `data-row`. */
	source?: { series?: number; row?: number };

	/** More `data-` attributes, as in the published library, such as `place: "inside"`; "" for one without a value. */
	data?: Record<string, string>;

	opacity: number;

	/** When it goes, it fades where it is on the screen; when it comes, it fades in at its new place. */
	stay?: boolean;

	/** How much later than the others it starts, as a share of the time of a move. */
	delay?: number;

	/** How long it takes, as a share of the time of a move, if not the whole; and its own CSS ease, such as `linear`. */
	length?: number;
	ease?: string;

	/** Part of the frame of the chart, such as a name: a rebuild leaves it as it is. */
	frame?: boolean;

	/** An annotation: at a build it comes once the shapes have settled. */
	note?: boolean;

	/** A shape in a mask instead of the drawing, such as a copy of a column under the cover of a reference line. */
	into?: MaskKind;

	/** Shown only where the mask of that kind lets it, such as a reference line and its cover, or a bar with the gap of a break. */
	mask?: MaskKind;
}

/** A mask of a drawing by name, such as `cover|0`, which shows reference line 0 in the background colour over columns, and `uncover|0`, which hides the line there. */
export type MaskKind = string;

/** A bar, a part of a stack. */
export interface Box extends Base {
	kind: "box";
	x: number;
	y: number;
	width: number;
	height: number;

	/** Rounded at the end that shows its value (`--tablechart-bar-radius`): the radius, and the side of its base, which stays square. */
	radius?: number;
	base?: "top" | "bottom" | "left" | "right";

	/** Round on every side, as a step of a waterfall that is not on the baseline. */
	floats?: boolean;
}

/** A line or an area: a height per row, and for an area a bottom per row. A row in a gap has no height. */
export interface Run extends Base {
	kind: "run";
	xs: number[];
	tops: number[];
	bottoms: number[] | null;
	gaps: boolean[];
	smooth: boolean;

	/** A step line: two points per row, one above the other where it steps, so none may be left out. */
	flat?: boolean;

	/** How much of it is shown, from its first row to its last, as when a line sweeps in from the left; all of it without. */
	reveal?: number;

	/** In a circle round this middle, as on a polar chart: `xs` are then angles, clockwise from the top, and the heights are radii. */
	polar?: { cx: number; cy: number };

	/** When each row starts and how long it takes, as shares of its time, as a polar line that grows out one category after the other. */
	rowTimes?: [delay: number, length: number][];

	/** An area that fades towards zero, as in the published library: where zero is, as a share of its height from its top. */
	fade?: number;
}

export interface Point extends Base {
	kind: "point";
	x: number;
	y: number;
	shape: Shape;
	open: boolean;
	size: number;

	/** On a large scatter chart, the rows whose markers are at the same spot and merged into this one. */
	merged?: number[];
}

/** A straight line: a gridline, a reference line, a leader. */
export interface Segment extends Base {
	kind: "segment";
	x1: number;
	y1: number;
	x2: number;
	y2: number;

	/** Across the whole plot, as a gridline: one that comes or goes has the ends of the others. */
	span?: boolean;

	/** The value of a gridline: one that comes starts where its value was, one that goes ends where its value will be. */
	level?: number;

	/** A short mark of an axis, by side: one that comes or goes has the ends of the others of its side, so it stays against the axis line. */
	tick?: string;

	/** A colour that changes with a move, as red, green and blue, such as of a border or of the line in a gap of a stack. */
	ink?: number[];

	/** A line that goes on to its label, as one path, so its dashes go on too. */
	elbow?: Elbow;

	/** A bracket from (x1, y1) to (x2, y2) over `at`, with round corners: up and down a column chart, or across a bar chart. */
	bracket?: { at: number; across: boolean };

	/** How much of it is drawn from its start, from 0 to 1, as a trend arrow or a bracket at a build. */
	draw?: number;

	/** An arrowhead this wide on each side, from its base at (x1, y1) to its tip at (x2, y2). */
	arrow?: number;

	/** A cut through a bar or an axis line, from (x1, y1) to (x2, y2), with `gap` between its two edges; `band` is the gap itself. */
	cut?: Cut;

	/** The middle it turns around when it moves, such as the leader of a slice round its ring, and its angle there, as on a text. */
	around?: [number, number];
	angle?: number;
}

export interface Cut {
	gap: number;
	zigzag: boolean;
	band: boolean;

	/** A zigzag in the line itself from (x1, y1) to (x2, y2), `gap` wide, which does not break it; `band` covers the straight line there. */
	inline?: boolean;
}

/**
 * Where a line goes on to: (x, y), with a bend at `bend`. Up the chart, from the foot of the line at y2 up to `bend`, across and up
 * to the label; across it, along the line to `bend`, up or down to y and on to x. Its corners are round, and flat where there is
 * no bend, with the same commands, so it moves from one to the other.
 */
export interface Elbow {
	x: number;
	y: number;
	bend: number;
	upright: boolean;
}

/** A slice of a ring or pie: angles in radians, clockwise from the top. */
export interface Arc extends Base {
	kind: "arc";
	cx: number;
	cy: number;
	inner: number;
	outer: number;
	start: number;
	span: number;

	/** The width of the gap at each side, and the radius of its corners, in pixels: at its start, and at its end if other. */
	gap?: number;
	corner?: number;
	cornerEnd?: number;

	/** On a track, the end radius of the slice before it, which its start curves round. */
	follow?: number;
}

/** A number, a name or a label, centred on its place. */
export interface Text extends Base {
	kind: "text";
	x: number;
	y: number;
	text: string;

	/** The middle it turns around when it moves, such as the middle of a ring, so it goes round rather than across. */
	around?: [number, number];

	/** Its angle round that middle, clockwise from the top, so it turns as its slice does rather than the short way. */
	angle?: number;

	/** A share of its font size, for texts that get smaller together to fit. */
	fit?: number;

	/** A minus right before its digits goes outside its box, so the digits are centred on its place. */
	hang?: boolean;

	/** Its text is markup, such as a label with the author's own elements (`annotations/label-markup.ts`). */
	markup?: boolean;

	/** A label whose text in square brackets opens and closes with a move: the text before it, in it and after it, and its width. */
	bracket?: [string, string, string, number];

	/** How far that text is open, from 0 to 1. */
	open?: number;

	/** It moves while it fades in or out, such as the label of a line that parts from another, out from under that one's label. */
	slides?: boolean;

	/** The attribute and the translation key of its text, such as the key of a name in the table, so a translation script finds it. */
	translation?: [string, string];

	/** At the start of a build: the value fades in once its mark has nearly settled, rather than with it. */
	late?: boolean;

	/** The place of what it belongs to, such as the point of a line or the end of a bar: where it cannot be seen, it stays as near to it. */
	anchor?: [number, number];

	/** The box it is cut off at, such as its part of a stack, and its own size, so it is cut off as the part gets smaller. */
	clip?: [number, number, number, number];
	size?: [number, number];

	/** Where a number can go, in order, if it has a choice; numbers with the same `lineUp` take the same place where they can. */
	places?: Place[];
	lineUp?: string;

	/** Numbers of a lower rank are placed first; without one, those with a single place come before those with a choice. */
	rank?: number;

	/** Where not all numbers of its series fit: 0 for the first that gets room, null for one that is left out then. */
	importance?: number | null;

	/** The last row of those with the same value, which a number on a step line stands for. */
	until?: number;

	/** Its series shows only its important numbers. */
	keyed?: boolean;

	/** How strong its halo in the background colour is, from 0 to 1, so it fades with a move. */
	halo?: number;

	/** Its halo comes as it settles, as for a gridline through it; else before the marks under it reach it. */
	haloLate?: boolean;

	/** How far it has the colour of a number inside a column, from 0 to 1, as for a number of a line that goes onto one; and its colours. */
	over?: number;
	overInk?: OverInk;
}

/** The colour of a number over a column, and the one it passes on the way there: that of the column, if it is between the two. */
export interface OverInk {
	ink: number[];
	through: number[];
}

/** A place for a text, and the place of what it belongs to there, such as the foot of a column for a number at its foot. */
export interface Place {
	x: number;
	y: number;
	anchor?: [number, number];

	/** A place to the side of a point, which keeps more room from numbers beside it. */
	aside?: boolean;

	/** Straight above or below its point. */
	straight?: boolean;

	/** Over a line, with a halo, for an important number with no clear place. */
	overLine?: boolean;
}

export type Mark = Box | Run | Point | Segment | Arc | Text;

export interface Scene {
	width: number;
	height: number;
	marks: Mark[];

	/** What the chart needs of its own, for a group with one scale. */
	needs?: Needs;

	/** Where the marks go, inside the room for the names and the axis, such as for a legend inside the plot. */
	plot?: { left: number; top: number; right: number; bottom: number };

	/** From a value of a series to its place along the value axis, and whether that axis goes across, as on a bar chart. */
	value?: { atOf: (series: number) => (value: number) => number; across: boolean; low?: number; cut?: ScaleCut | null; atY?: (value: number) => number };

	/** How many rows from the start do not fit and are left out, as on a candlestick; the line under the chart says so. */
	cropped?: number;
}

/** How long a move takes, in milliseconds. */
export interface Timing {
	duration: number;

	/** A CSS ease, such as `ease-in-out`; without one, the ease of a toggle, which slows down to its end. */
	ease?: string;

	/** Keeps the clock of a move that is running, so a resize on every frame does not start its fades again and again. */
	keepClock?: boolean;

	/** When the move began, by `performance.now()`: it goes on from there, as a build that gets a new size while it runs. */
	since?: number;
}

/** Whether a number is inside its bar or part of a stack. */
export const isInside = (mark: Mark): boolean => mark.data?.place === "inside";

/** The classes of a row of the table on every mark of that row, such as its bar, its value and its name. */
export const withRowClasses = (scene: Scene, classes: string[][]): Scene => {
	if (!classes.some((own) => own.length)) return scene;

	return {
		...scene,
		marks: scene.marks.map((mark) => {
			// A number may have them already, from when it was measured.
			const has = mark.class.split(" ");
			const own = (classes[mark.source?.row ?? -1] ?? []).filter((name) => !has.includes(name));
			return own.length ? { ...mark, class: `${mark.class} ${own.join(" ")}` } : mark;
		}),
	};
};
