// Pointing at a row, or tapping it, shows its values: in a tooltip, or in a crosshair on a line or area chart.
import { tapOf } from "./tap";
import type { Scene } from "../scene";
import { type Area, rowAreas, rowAt, sliceAreas, sliceAt } from "./rows";
import { attachKeys } from "./keys";
import { type Near, nearestIn } from "./near";
import { mouseStill, pointerMoves, pointerRests, scaleOf, watchPointer } from "./tip";

export interface PointChart {
	figure: HTMLElement;
	plot: HTMLElement;

	/** Only while the chart leaves numbers out (`data-left-out`). */
	auto: boolean;

	/** The scene the chart shows, or is on its way to; the number of rows; whether the values go across, as on a bar chart. */
	scene: () => Scene | null;
	rows: number;
	across: () => boolean;

	/** Whether a move runs, such as a build or a toggle: the marks are not where they will be yet. */
	moving: () => boolean;

	/** The name of the plot for screen readers, and whether Up and Down move between lines, as on a crosshair. */
	label: string;
	lines: boolean;

	/** The rows are the slices of a donut or pie, found by their angle round the middle. */
	slices: boolean;

	/** The rows of the type itself, such as the markers of a scatter chart. */
	own?: () => { rowAt?: (scene: Scene, x: number, y: number) => number | null; areas?: (scene: Scene) => Map<number, Area>; inOrder?: boolean; nearest?: boolean } | undefined;

	/** Only the series of the mark under the pointer (`data-chart-tooltip="point"`), not the whole row. */
	point: boolean;
}

/** What shows the values of a row: a tooltip or a crosshair. */
export interface View {
	/** `y` is where the pointer is up the plot, and `area` the box of the marks of the row, in pixels of the plot; `series` is the one pointed at. */
	show: (row: number, y: number, area: Area, series?: number) => void;
	hide: () => void;

	/** The mouse has left the plot, or a touch was cancelled. */
	leave: () => void;

	/** The row it shows for this chart, or null. */
	shown: () => number | null;
}

export interface Pointing {
	/** A move has ended: the row the pointer waited on shows now. */
	settled: () => void;

	/** Shows the row at a place on the screen, such as under a finger that holds still. */
	at: (clientX: number, clientY: number) => void;
}

// ---------------------------------------------------------------------------------------------------------------------------------

// With `data-chart-tooltip="point"`, the pointer is on a mark up to this many pixels from it.
const POINT_REACH = 6;

type Pointed = [row: number, y: number, near?: Near];

/** The marker that the tooltip is about gets `data-pointed`, so it can be larger; null takes it away. */
const markPointed = (plot: HTMLElement, row: number | null, series?: number): void => {
	for (const point of plot.querySelectorAll(".tablechart-point[data-pointed]")) point.removeAttribute("data-pointed");
	if (row === null || series === undefined) return;
	plot.querySelector(`.tablechart-point[data-series="${series + 1}"][data-row="${row + 1}"]`)?.setAttribute("data-pointed", "");
};

export const attachPointing = (chart: PointChart, view: View): Pointing => {
	const { figure, plot } = chart;
	plot.setAttribute("data-hover", "");

	// A drag over the chart for its values starts no selection of the text around it.
	plot.addEventListener("selectstart", (event) => event.preventDefault());
	watchPointer();

	// The boxes of the rows, made again only for a new scene.
	let known: { scene: Scene; areas: Map<number, Area> } | null = null;

	const areasOf = (scene: Scene): Map<number, Area> => {
		const own = chart.own?.();
		if (known?.scene !== scene) known = { scene, areas: own?.areas ? own.areas(scene) : chart.slices ? sliceAreas(scene) : rowAreas(scene, chart.rows) };
		return known.areas;
	};

	const close = () => {
		markPointed(plot, null);
		if (view.shown() !== null) view.hide();
	};

	// The row the pointer is on, its height, and the marker, column or wedge nearest to it, which show once a move that runs has ended.
	let pointed: Pointed | null = null;
	let pointedSeries: number | undefined;

	const show = ([row, y, near]: Pointed): void => {
		const scene = chart.scene();
		const found = near?.area ?? (scene && areasOf(scene).get(row));
		if (!found) return close();
		// Round, the marker can be under the pointer; the tooltip then goes above the pointer, where a finger does not cover it.
		const area = chart.own?.()?.nearest && y < found.top ? { ...found, top: y } : found;
		pointedSeries = near?.series;
		markPointed(plot, row, near?.series);
		view.show(row, y, area, near?.series);
	};

	const tap = tapOf(plot);

	// The row at a place on the screen and the height there in the plot, or null; it closes what shows if there is none.
	const rowAtPoint = (clientX: number, clientY: number): Pointed | null => {
		const scene = chart.scene();
		if (!scene || figure.hasAttribute("data-waiting")) return null;

		// `auto`: only while the chart leaves numbers out, which can change with its width.
		if (chart.auto && !figure.hasAttribute("data-left-out")) {
			close();
			return null;
		}


		// From the screen to pixels of the plot, which can be scaled with a CSS transform.
		const box = plot.getBoundingClientRect();
		const scale = scaleOf(plot, box.width);
		const [x, y] = [(clientX - box.left) / scale, (clientY - box.top) / scale];

		// A finger that has the drag keeps its row also past the edges of the plot.
		const plotArea = scene.plot ?? { left: 0, top: 0, right: scene.width, bottom: scene.height };
		const kept = plot.hasAttribute("data-dragging");
		const within = (value: number, low: number, high: number) => (kept ? Math.min(Math.max(value, low), high) : value);
		const [atX, atY] = [within(x, plotArea.left, plotArea.right), within(y, plotArea.top, plotArea.bottom)];
		const own = chart.own?.();
		const row = own?.rowAt ? own.rowAt(scene, atX, atY) : chart.slices ? sliceAt(scene, atX, atY) : rowAt(areasOf(scene), scene, atX, atY, chart.across());
		const near = row === null || chart.slices || !(chart.point || own?.nearest) ? undefined : (nearestIn(scene, row, atX, atY) ?? undefined);
		const missed = chart.point && (!near || near.distance > POINT_REACH);
		pointed = row === null || missed ? null : [row, y, near];
		if (pointed && !chart.moving()) return pointed;
		close();
		return null;
	};

	const point = (event: PointerEvent) => {
		const touch = event.pointerType !== "mouse";
		const touched = touch ? tap(event) : null;
		if (touch && !touched) return;

		// A click or a tap is meant; a mouse that did not move is not.
		if (event.type === "pointerdown" || touch) pointerMoves();
		else if (event.type === "pointerup" || mouseStill() || pointerRests()) return;

		// On a legend inside the plot, the pointer is on the names, not on a row.
		if ((event.target as Element).closest?.(".tablechart-legend")) return close();
		const row = rowAtPoint(event.clientX, event.clientY);
		if (row === null) return;

		// A second short tap on the open row closes it.
		if (touch && touched !== "drag" && view.shown() === row[0] && pointedSeries === row[2]?.series) return touched === "short" ? close() : undefined;
		show(row);
	};

	attachKeys({ figure, plot, label: chart.label, auto: chart.auto, scene: chart.scene, areas: areasOf, rows: chart.rows, across: chart.across, lines: chart.lines, slices: chart.slices || !!chart.own?.()?.inOrder, moving: chart.moving }, view);
	plot.addEventListener("pointermove", point);
	plot.addEventListener("pointerdown", point);
	plot.addEventListener("pointerup", point);

	plot.addEventListener("pointercancel", (event) => {
		tap(event);
		markPointed(plot, null);
		if (view.shown() !== null) view.leave();
	});

	plot.addEventListener("pointerleave", (event) => {
		// A tap ends with the pointer leaving; it stays until the next tap elsewhere.
		if (event.pointerType !== "mouse") return;
		pointed = null;
		markPointed(plot, null);
		if (view.shown() !== null) view.leave();
	});

	return {
		settled: () => {
			if (pointed && !pointerRests()) show(pointed);
		},
		at: (clientX, clientY) => {
			const row = rowAtPoint(clientX, clientY);
			if (row) show(row);
		},
	};
};
