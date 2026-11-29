// A label above the bars that moved away from its reference line gets a connector to it, in the look of the line.
import { BADGE_CLASS, REFERENCE_CLASS, VIEWBOX_WIDTH } from "../config";
import { short, svgEl } from "../draw/svg";
import { sizeOf } from "../layout/measure";

export const REFERENCE_CONNECTOR_CLASS = "tablechart-reference-connector";

// The room between the labels and the bars for the connectors, in pixels.
export const CONNECTOR_ROOM = 10;

// How round the corners of a connector are, in pixels, if its parts are long enough.
const CORNER = 4;

const sign = (value: number): number => (value < 0 ? -1 : 1);

// A connector leaves its label this far in from the ends of its side, in pixels, clear of the rounded corners.
const INSET = 8;

/** Where on its side a connector leaves the label: the point nearest the line, so it is straight while the line is under the label. */
export const leaveAt = (line: number, middle: number, size: number, unit: number): number => {
	const room = Math.max(size / 2 - INSET * unit, 0);
	return Math.min(Math.max(line, middle - room), middle + room);
};

/** Down from (x0, y0) to `bend`, across to x1, and down to y1, with rounded corners; straight down if x1 is under x0. */
export const elbowDown = (x0: number, y0: number, bend: number, x1: number, y1: number, unit: number): string => {
	if (Math.abs(x1 - x0) < 0.5 * unit) return `M${short(x1)},${short(y0)}V${short(y1)}`;
	const across = sign(x1 - x0);
	const round = Math.min(CORNER * unit, Math.abs(x1 - x0) / 2, bend - y0, y1 - bend);
	return [
		`M${short(x0)},${short(y0)}V${short(bend - round)}`,
		`Q${short(x0)},${short(bend)} ${short(x0 + across * round)},${short(bend)}H${short(x1 - across * round)}`,
		`Q${short(x1)},${short(bend)} ${short(x1)},${short(bend + round)}V${short(y1)}`,
	].join("");
};

/** Across from (x0, y0) to `bend`, up or down to y1, and across to x1, with rounded corners; straight across if y1 is level with y0. */
export const elbowAcross = (x0: number, y0: number, bend: number, y1: number, x1: number, unit: number): string => {
	if (Math.abs(y1 - y0) < 0.5 * unit) return `M${short(x0)},${short(y0)}H${short(x1)}`;
	const across = sign(x1 - x0);
	const down = sign(y1 - y0);
	const round = Math.min(CORNER * unit, Math.abs(y1 - y0) / 2, Math.abs(bend - x0), Math.abs(x1 - bend));
	return [
		`M${short(x0)},${short(y0)}H${short(bend - across * round)}`,
		`Q${short(bend)},${short(y0)} ${short(bend)},${short(y0 + down * round)}V${short(y1 - down * round)}`,
		`Q${short(bend)},${short(y1)} ${short(bend + across * round)},${short(y1)}H${short(x1)}`,
	].join("");
};

/**
 * The dashes of a connector go on from those of its line, so the join has no dash that is too long or too short.
 * `join` is the end of the connector that meets the line; at its start, `before` is the length of the line in pixels.
 */
export const continueDash = (path: SVGPathElement, unit: number, join: "start" | "end", before = 0): void => {
	const parts = getComputedStyle(path).strokeDasharray.split(/[\s,]+/).map(Number.parseFloat).filter(Number.isFinite);
	const pattern = parts.length % 2 ? [...parts, ...parts] : parts;
	const period = pattern.reduce((sum, part) => sum + part, 0);
	if (!period) return;

	const modulo = (value: number) => ((value % period) + period) % period;
	const length = path.getTotalLength() / unit;
	path.style.strokeDashoffset = `${join === "end" ? modulo(-length) : modulo(before)}px`;
};

/**
 * From the bottom of each label to the top of its line: straight down if the line is under the label, else down, across and down.
 * `lead` is where the lines start; `room` is the space above it for the connectors, under the labels.
 */
export const connectAbove = (svg: SVGSVGElement, badges: HTMLElement[], unit: number, lead: number, room: number): void => {
	if (!room) return;
	const bottom = lead - room;
	const bend = bottom + room / 2;

	for (const badge of badges) {
		const lineAt = Number(badge.dataset.lineAt);
		if (!Number.isFinite(lineAt)) continue;

		const labelAt = (Number.parseFloat(badge.style.left) / 100) * VIEWBOX_WIDTH;
		const from = leaveAt(lineAt, labelAt, sizeOf(badge).width * unit, unit);

		const path = svgEl("path", {
			class: REFERENCE_CONNECTOR_CLASS,
			d: elbowDown(from, bottom, bend, lineAt, lead, unit),
			"data-note": badge.dataset.note ?? "",
			"data-kind": "above",
			"data-bottom": bottom,
			"data-bend": bend,
			"data-lead": lead,
			...(badge.dataset.line === "dotted" && { "data-line": "dotted" }),
			style: `--after:${badge.style.getPropertyValue("--after") || 0}`,
		});

		svg.appendChild(path);
		continueDash(path, unit, "end");
	}

	// A line that joins another has no label of its own, but a straight piece up to the row, so it keeps its length when it moves.
	for (const line of joinedLines(svg, "vertical")) {
		const box = line.getBBox();
		const path = svgEl("path", {
			class: REFERENCE_CONNECTOR_CLASS,
			d: `M${short(box.x)},${short(bottom)}V${short(lead)}`,
			"data-note": line.dataset.note ?? "",
			"data-kind": "above",
			"data-joined": "",
			"data-bottom": bottom,
			"data-bend": bend,
			"data-lead": lead,
			...(line.dataset.line === "dotted" && { "data-line": "dotted" }),
		});

		svg.appendChild(path);
		continueDash(path, unit, "end");
	}
};

/** The reference lines that join another, across or up: hidden, but there, so they can move out when the lines part. */
export const joinedLines = (svg: SVGSVGElement, way: "vertical" | "horizontal"): SVGGraphicsElement[] =>
	Array.from(svg.querySelectorAll<SVGGraphicsElement>(`.${REFERENCE_CLASS}[data-joined]:not([data-kind="cover"])`)).filter((line) => {
		const box = line.getBBox();
		return way === "vertical" ? box.width < box.height : box.height < box.width;
	});

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Draws a connector again from where its line and its label are now, such as on each frame of a toggle, while the line moves with a
 * transform and the label with its own.
 */
export const redrawConnector = (path: SVGPathElement, svg: SVGSVGElement, plot: HTMLElement): void => {
	const note = path.dataset.note;
	const line = svg.querySelector<SVGGraphicsElement>(`.${REFERENCE_CLASS}:not([data-kind="cover"])[data-note="${note}"]`);
	const badge = plot.querySelector<HTMLElement>(`.${BADGE_CLASS}[data-note="${note}"]`);
	if (!line || !badge) return;

	const drawing = svg.getBoundingClientRect();
	const unit = VIEWBOX_WIDTH / (drawing.width || 1);

	// The piece of a line that joins another fades and shows with that line; while its label still shows, it goes to that label.
	if (path.hasAttribute("data-joined")) {
		path.style.visibility = line.style.visibility;
		path.style.opacity = line.style.opacity;

		if (badge.hidden || !badge.offsetWidth) {
			redrawJoined(path, line, unit);
			return;
		}
	}
	// Where the line is now: it moves with a transform, or its path changes shape, as when two lines part.
	const { e: shiftX, f: shiftY } = line.transform.baseVal.consolidate()?.matrix ?? { e: 0, f: 0 };
	const lineBox = line.getBBox();
	const label = badge.getBoundingClientRect();
	const number = (name: string) => Number(path.getAttribute(name));

	if (path.dataset.kind === "above") {
		const labelAt = (label.left + label.width / 2 - drawing.left) * unit;
		const at = lineBox.x + shiftX;
		const from = leaveAt(at, labelAt, label.width * unit, unit);
		path.setAttribute("d", elbowDown(from, number("data-bottom"), number("data-bend"), at, number("data-lead"), unit));
		continueDash(path, unit, "end");
		return;
	}

	const right = path.dataset.kind === "right";
	const lineEnd = (right ? lineBox.x + lineBox.width : lineBox.x) + shiftX;
	const at = lineBox.y + shiftY;
	const y = leaveAt(at, (label.top + label.height / 2 - drawing.top) * unit, label.height * unit, unit);
	const [bend, edge] = [number("data-bend"), number("data-edge")];
	path.setAttribute("d", right ? elbowAcross(lineEnd, at, bend, y, edge, unit) : elbowAcross(edge, y, bend, at, lineEnd, unit));
	continueDash(path, unit, right ? "start" : "end", Number(badge.dataset.lineLength) / unit);
};

/** The straight piece of a line that joins another: up to the row of labels, or on to the side, where the line is now. */
const redrawJoined = (path: SVGPathElement, line: SVGGraphicsElement, unit: number): void => {
	const { e: shiftX, f: shiftY } = line.transform.baseVal.consolidate()?.matrix ?? { e: 0, f: 0 };
	const box = line.getBBox();
	const number = (name: string) => Number(path.getAttribute(name));

	if (path.dataset.kind === "above") {
		path.setAttribute("d", `M${short(box.x + shiftX)},${short(number("data-bottom"))}V${short(number("data-lead"))}`);
		continueDash(path, unit, "end");
		return;
	}

	const right = path.dataset.kind === "right";
	const y = short(box.y + shiftY);
	path.setAttribute("d", right ? `M${short(box.x + box.width + shiftX)},${y}H${short(number("data-edge"))}` : `M${short(number("data-edge"))},${y}H${short(box.x + shiftX)}`);
	continueDash(path, unit, right ? "start" : "end", box.width / unit);
};
