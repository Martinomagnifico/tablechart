// The tooltip or crosshair of a chart, from `tooltip` and `data-chart-tooltip`, and the drag of a finger along it.
import type { Config } from "../config";
import { attachTouchDrag } from "./touch-drag";
import type { Ask, Data } from "../data";
import type { Mover } from "../engine/mover";
import type { Scene } from "../scene";
import type { ChartType } from "../types/registry";
import { attachPointing, type Pointing, type View } from "./attach";
import { withCrosshair } from "./crosshair";
import { type KeyAsk, tipKeyOf } from "./tip-keys";
import { tipRowOf, tipSliceOf, titleOf } from "./tip-rows";
import type { TipRow } from "./tip-content";
import { crossView, tipView } from "./views";

export interface PointingAsk {
	figure: HTMLElement;
	plot: HTMLElement;
	layer: HTMLElement;
	config: Config;
	tooltip: Config["tooltip"];
	data: Data;
	move: Mover;

	/** Lines or areas, which can have a crosshair; bars, whose rows go down; the slices of a donut or pie. */
	lines: boolean;
	slices: boolean;
	across: () => boolean;

	off: ReadonlySet<number>;
	stacked: boolean;
	waiting: () => Ask["waiting"];

	/** The tooltip lines of the type, if it has its own; and its own rows, such as the markers of a scatter chart. */
	own: () => ChartType["tooltip"];
	ownRows: () => ChartType["pointing"];
	ownCross: () => ChartType["crosshair"];

	/** The side of the numbers of the value axis, where the values of a crosshair go. */
	axis: () => Ask["axis"];

	/** For the keys of the series, and the colour of text on each series. */
	keys: () => KeyAsk;
	inks: () => string[];
}

/** The series pointed at in bold; with `data-chart-tooltip="point"`, only that series. */
const pointedIn = (tip: TipRow, series: number, only: boolean): TipRow => {
	const lines = tip.lines.map((line) => ({ ...line, focus: line.series === series && tip.lines.length > 1 }));
	return { ...tip, lines: only ? lines.filter((line) => line.series === series).map((line) => ({ ...line, focus: false })) : lines };
};

/** Attaches the tooltip, or the crosshair; null if the chart has neither. */
export const attachTooltip = (ask: PointingAsk): Pointing | null => {
	const { figure, plot, layer, config, tooltip, data, move } = ask;
	if (!tooltip) return null;
	const crosses = tooltip === "crosshair" && (ask.lines || !!ask.ownCross());

	// The scene under the crosshair while one shows; any other move ends it.
	let crossed: { base: Scene; shown: Scene } | null = null;
	const plainGoal = () => (crossed && move.goal() === crossed.shown ? crossed.base : move.goal());

	// Whether the last pointer was a finger; the keyboard counts as not.
	let touch = false;
	plot.addEventListener("pointerdown", (event) => (touch = event.pointerType === "touch"), { passive: true });
	plot.addEventListener("pointermove", (event) => (touch = event.pointerType === "touch"), { passive: true });
	plot.addEventListener("keydown", () => (touch = false));

	const cross = (row: number, near: number) => {
		const base = plainGoal();
		if (!base) return;
		const asked = { data, row, near, layer, axis: ask.axis(), inks: ask.inks(), title: titleOf(figure, data, row), text: getComputedStyle(figure).color, touch };
		const own = ask.ownCross();
		crossed = { base, shown: (typeof own === "function" ? own : withCrosshair)(base, asked) };
		move.go(crossed.shown);
	};

	const uncross = () => {
		if (crossed && move.goal() === crossed.shown) move.go(crossed.base);
		crossed = null;
	};

	const tipOf = (row: number, series?: number) => {
		const asked = { figure, data, off: ask.off, waiting: ask.waiting(), stacked: ask.stacked, totalLabel: config.totallabel, keyOf: (series: number) => tipKeyOf(ask.keys(), series), own: ask.own() };
		const rows = ask.ownRows();
		if (rows?.tip) return rows.tip(data, row, { off: ask.off, title: (other) => titleOf(figure, data, other), keyOf: asked.keyOf, scene: plainGoal() ?? undefined });
		const tip = ask.slices ? tipSliceOf(asked, row) : tipRowOf(asked, row);
		return tip && series !== undefined ? pointedIn(tip, series, tooltip === "point") : tip;
	};

	const view: View = crosses ? crossView(plot, cross, uncross) : tipView(figure, plot, config, tipOf);
	const auto = tooltip === "auto";
	const pointing = attachPointing({ figure, plot, auto, scene: plainGoal, rows: data.names.length, across: ask.across, moving: move.moving, label: config.keyslabel, lines: crosses, slices: ask.slices, own: ask.ownRows, point: tooltip === "point" }, view);
	attachTouchDrag(plot, figure, config, () => !auto || figure.hasAttribute("data-left-out"), pointing.at);
	return pointing;
};
