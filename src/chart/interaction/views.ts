// The two ways a row shows its values when it is pointed at: a tooltip beside its marks, or a crosshair through it.
import type { Config } from "../config";
import type { View } from "./attach";
import type { Area } from "./rows";
import { tipNodes, type TipRow } from "./tip-content";
import { hideTipSoon, releaseTip, scaleOf, showTip, tipOwner, tipRow } from "./tip";

/** A tooltip above the marks of the row, with the lines of `tipOf`. */
export const tipView = (figure: HTMLElement, plot: HTMLElement, config: Config, tipOf: (row: number, series?: number) => TipRow | null): View => {
	// From pixels of the plot to the screen.
	const anchorOf = (area: Area): DOMRect => {
		const box = plot.getBoundingClientRect();
		const scale = scaleOf(plot, box.width);
		return new DOMRect(box.left + area.left * scale, box.top + area.top * scale, (area.right - area.left) * scale, (area.bottom - area.top) * scale);
	};

	return {
		show: (row, _y, area, series) => {
			const tip = tipOf(row, series);
			if (tip) showTip({ figure, plot }, row, tipNodes(tip), anchorOf(area), config, series);
			else releaseTip(figure);
		},
		hide: () => releaseTip(figure),
		leave: hideTipSoon,
		shown: () => (tipOwner()?.figure === figure ? tipRow() : null),
	};
};

/** A crosshair through the row, from `cross`, which a tap elsewhere on the page takes away too. */
export const crossView = (plot: HTMLElement, cross: (row: number, y: number) => void, uncross: () => void): View => {
	let shown: number | null = null;

	const hide = () => {
		if (shown === null) return;
		shown = null;
		uncross();
	};

	document.addEventListener("pointerdown", (event) => {
		if (!plot.contains(event.target as Node)) hide();
	});

	return {
		show: (row, y) => {
			shown = row;
			cross(row, y);
		},
		hide,
		leave: hide,
		shown: () => shown,
	};
};
