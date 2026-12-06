// A finger that starts to move sideways over a chart with a tooltip or crosshair, or that stays still on it for a moment: the chart
// gets the drag, and the page does not scroll. While it has the drag, the plot has `data-dragging`.
import type { Config } from "../../js/config";
import { debug } from "../../js/shared/debug";

export interface TouchDrag {
	/** The whole angle around horizontal, in degrees, in which a drag goes to the chart, half above and half below; a negative angle is around upright. */
	angle: number;

	/** How far the finger moves, in pixels, before the direction counts. */
	distance: number;

	/** How long a finger stays still, in milliseconds, before the chart gets the drag; 0 for never. */
	hold: number;
}

// A hold starts where a tap ends (300ms in tap.ts), so a shorter touch still opens and closes.
const TOUCH_DRAG: TouchDrag = { angle: 120, distance: 4, hold: 300 };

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
 * The first move of a finger decides: inside the angle, and the chart gets the whole drag, also up and down; else
 * the page scrolls. A finger that stays still for `hold` gets the drag too, and `held` shows the row under it at once. Two fingers
 * always go to the page, for zoom. `active` is false while the chart shows no tooltip.
 */
export const attachTouchDrag = (plot: HTMLElement, figure: HTMLElement, config: Config, active: () => boolean, held: (x: number, y: number) => void): void => {
	const settings = touchDragOf(figure, config);
	if (!settings) return;

	let start: { x: number; y: number } | null = null;
	let owner: "chart" | "page" | null = null;
	let timer = 0;

	const take = () => {
		owner = "chart";
		plot.setAttribute("data-dragging", "");
	};

	const end = () => {
		clearTimeout(timer);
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
			clearTimeout(timer);
			if (owner || !settings.hold) return;

			timer = window.setTimeout(() => {
				if (owner || !start || !active()) return;
				take();
				held(start.x, start.y);
			}, settings.hold);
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
				clearTimeout(timer);

				// From horizontal, or from upright with a negative angle, as half of the whole angle is on each side.
				const angle = (Math.atan2(Math.abs(down), Math.abs(across)) * 180) / Math.PI;
				const away = settings.angle < 0 ? 90 - angle : angle;
				if (away <= Math.abs(settings.angle) / 2 && active()) take();
				else owner = "page";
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
