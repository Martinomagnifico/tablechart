// The number of a part of a stack that comes or goes stays on that part and is cropped by it, frame by frame. A move of the browser
// itself runs on its own clock in Safari, so the number and its crop would not keep step with the part.

import { movesStart } from "./animate";

type Edges = { top: number; right: number; bottom: number; left: number };

// ---------------------------------------------------------------------------------------------------------------------------------

// Where a part is on the screen now, from its own box through the transforms above it.
const edgesOf = (part: SVGGraphicsElement): Edges => {
	const own = part.getBBox();
	const screen = DOMMatrix.fromMatrix(part.getScreenCTM() ?? undefined);
	const first = new DOMPoint(own.x, own.y).matrixTransform(screen);
	const last = new DOMPoint(own.x + own.width, own.y + own.height).matrixTransform(screen);

	return {
		top: Math.min(first.y, last.y),
		right: Math.max(first.x, last.x),
		bottom: Math.max(first.y, last.y),
		left: Math.min(first.x, last.x),
	};
};

/** Keeps `text` in the middle of `part` along `axis` (0 across, 1 up), and crops it to that part, until `duration` is over. */
export const followPart = (text: HTMLElement, part: Element, axis: number, duration: number): void => {
	const box = text.getBoundingClientRect();
	const scale = box.width / (text.offsetWidth || 1) || 1;
	const start = movesStart();

	const write = () => {
		const seen = edgesOf(part as SVGGraphicsElement);
		const shiftX = axis ? 0 : (seen.left + seen.right) / 2 - (box.left + box.right) / 2;
		const shiftY = axis ? (seen.top + seen.bottom) / 2 - (box.top + box.bottom) / 2 : 0;

		const top = Math.max(0, seen.top - (box.top + shiftY));
		const right = Math.max(0, box.right + shiftX - seen.right);
		const bottom = Math.max(0, box.bottom + shiftY - seen.bottom);
		const left = Math.max(0, seen.left - (box.left + shiftX));

		text.style.translate = `${shiftX / scale}px ${shiftY / scale}px`;
		text.style.clipPath = `inset(${top / scale}px ${right / scale}px ${bottom / scale}px ${left / scale}px)`;
	};

	const frame = (now: number) => {
		if (!text.isConnected || !part.isConnected) return;

		if (now - start >= duration) {
			text.style.removeProperty("translate");
			text.style.removeProperty("clip-path");
			return;
		}

		write();
		requestAnimationFrame(frame);
	};

	write();
	requestAnimationFrame(frame);
};
