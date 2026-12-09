// A finger opens or closes on lift, so a scroll or a drag that starts on the chart does not open or close it on the way.
const TAP_TIME = 300;
const TAP_DISTANCE = 10;

/**
 * - `short`: a tap, which opens or closes.
 * - `long`: a press that stays, which opens but does not close.
 * - `drag`: a move while the chart has the drag, which follows the finger.
 */
export type Touched = "short" | "long" | "drag" | null;

/** Reads a touch on the plot from its pointer events: down, move, up and cancel. */
export const tapOf = (plot: HTMLElement): ((event: PointerEvent) => Touched) => {
	let start: { x: number; y: number; time: number } | null = null;

	return (event) => {
		if (event.type === "pointerdown") {
			start = { x: event.clientX, y: event.clientY, time: event.timeStamp };
			return null;
		}

		if (event.type === "pointermove") {
			if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_DISTANCE) start = null;
			return plot.hasAttribute("data-dragging") ? "drag" : null;
		}

		const began = start;
		start = null;
		if (event.type !== "pointerup" || !began) return null;
		return event.timeStamp - began.time < TAP_TIME ? "short" : "long";
	};
};
