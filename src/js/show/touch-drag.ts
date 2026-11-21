// A finger that starts to move sideways over a chart with a tooltip or crosshair: the chart gets the drag, and the page does not scroll.
import type { Config } from "../config";
import { debug } from "../shared/debug";

export interface TouchDrag {
	/** The largest angle from horizontal, in degrees, at which the chart gets the drag. */
	angle: number;

	/** How far the finger moves, in pixels, before the direction counts. */
	distance: number;
}

export const TOUCH_DRAG: TouchDrag = { angle: 60, distance: 4 };

// ---------------------------------------------------------------------------------------------------------------------------------

// `data-chart-touchdrag`, or else the `touchdrag` option. Null if it is off.
const touchDragOf = (figure: HTMLElement, config: Config): TouchDrag | null => {
	const asked = figure.getAttribute("data-chart-touchdrag");
	let value = config.touchdrag;

	if (asked !== null) {
		try {
			value = asked.trim() === "" ? true : JSON.parse(asked);
		} catch {
			debug.log(`data-chart-touchdrag="${asked}" is not true, false or an object such as {"angle": 45}.`, figure);
		}
	}

	if (value === false) return null;
	return { ...TOUCH_DRAG, ...(typeof value === "object" ? value : {}) };
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * The first movement of a finger decides: closer to horizontal than the angle, and the chart gets the whole drag, also up and
 * down; else the page scrolls. Two fingers always go to the page, for zoom. `active` is false while the chart shows no tooltip.
 */
export const attachTouchDrag = (plot: HTMLElement, figure: HTMLElement, config: Config, active: () => boolean): void => {
	const settings = touchDragOf(figure, config);
	if (!settings) return;

	let start: { x: number; y: number } | null = null;
	let owner: "chart" | "page" | null = null;

	const end = () => {
		start = null;
		owner = null;
		plot.removeAttribute("data-dragging");
	};

	plot.addEventListener(
		"touchstart",
		(event) => {
			const touch = event.touches[0];
			start = { x: touch.clientX, y: touch.clientY };
			owner = event.touches.length > 1 ? "page" : null;
		},
		{ passive: true }
	);

	plot.addEventListener(
		"touchmove",
		(event) => {
			if (!start || owner === "page") return;

			if (event.touches.length > 1) {
				end();
				owner = "page";
				return;
			}

			if (owner === null) {
				const touch = event.touches[0];
				const across = touch.clientX - start.x;
				const down = touch.clientY - start.y;
				if (Math.hypot(across, down) < settings.distance) return;

				const angle = (Math.atan2(Math.abs(down), Math.abs(across)) * 180) / Math.PI;
				owner = angle <= settings.angle && active() ? "chart" : "page";
				if (owner === "chart") plot.setAttribute("data-dragging", "");
			}

			// Also kept from a parent that swipes, such as the slides of a presentation.
			if (owner === "chart" && event.cancelable) {
				event.preventDefault();
				event.stopPropagation();
			}
		},
		{ passive: false }
	);

	plot.addEventListener("touchend", end);
	plot.addEventListener("touchcancel", end);
};
