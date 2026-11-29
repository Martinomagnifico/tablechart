// The slices of a donut or pie on a toggle: each turns from its old length and start to its new ones, and the gaps turn with them.
import { DIVIDE_CLASS, SLICE_CLASS } from "../../config";
import { SLICE_EDGE_CLASS } from "../../colour/edges/slices";
import type { ChartState } from "../../types";
import { eachFrame } from "./animate";
import { markKey, type Snapshot } from "./snapshot";

interface Turn {
	slice: SVGCircleElement;
	from: [number, number];
	to: [number, number];
	circle: number;
}

/** The length and the start of a slice along its ring, as it is now. */
const arcOf = (slice: Element): [number, number] => [
	Number.parseFloat((slice as SVGElement).style.getPropertyValue("--arc")) || 0,
	Number.parseFloat(slice.getAttribute("stroke-dashoffset") ?? "0") || 0,
];

const write = (slice: SVGCircleElement, [arc, offset]: [number, number], circle: number): void => {
	slice.style.setProperty("--arc", arc.toFixed(2));
	slice.setAttribute("stroke-dasharray", `${arc.toFixed(2)} ${(circle - arc).toFixed(2)}`);
	slice.setAttribute("stroke-dashoffset", offset.toFixed(2));
};

/** The lines of the gaps follow the start of each slice; their ends keep their distance from the middle. */
const turnGaps = (svg: SVGSVGElement, slices: SVGCircleElement[]): void => {
	const [first] = slices;
	if (!first) return;

	const middleX = Number(first.getAttribute("cx"));
	const middleY = Number(first.getAttribute("cy"));
	const angles = slices.map((slice) => -(Number.parseFloat(slice.getAttribute("stroke-dashoffset") ?? "0") || 0) / Number(slice.getAttribute("r")) - Math.PI / 2);

	for (const mask of svg.querySelectorAll("defs > mask")) {
		mask.querySelectorAll(`line.${DIVIDE_CLASS}`).forEach((line, index) => {
			const angle = angles[index];
			if (angle === undefined) return;

			for (const [x, y] of [["x1", "y1"], ["x2", "y2"]]) {
				const distance = Math.hypot(Number(line.getAttribute(x)) - middleX, Number(line.getAttribute(y)) - middleY);
				line.setAttribute(x, String(middleX + Math.cos(angle) * distance));
				line.setAttribute(y, String(middleY + Math.sin(angle) * distance));
			}
		});
	}
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Turns the slices of the new drawing from where they were in `before`. */
export const morphSlices = (before: Snapshot, state: ChartState, duration: number): void => {
	const turns: Turn[] = Array.from(state.svg.querySelectorAll<SVGCircleElement>(`circle:is(.${SLICE_CLASS}, .${SLICE_EDGE_CLASS})`)).flatMap((slice) => {
		const old = before.marks.get(markKey(slice))?.[0];
		const circle = Number.parseFloat(slice.style.getPropertyValue("--circ")) || 0;
		if (!old || !circle) return [];

		const from = arcOf(old.element);
		const to = arcOf(slice);
		return from[0] === to[0] && from[1] === to[1] ? [] : [{ slice, from, to, circle }];
	});

	if (!turns.length) return;

	const slices = Array.from(state.svg.querySelectorAll<SVGCircleElement>(`circle.${SLICE_CLASS}`)).sort(
		(first, second) => Number(first.dataset.slice) - Number(second.dataset.slice)
	);

	// The rounded corners are cut for the new places: they wait until the slices are there.
	const corners = Array.from(state.svg.querySelectorAll<SVGPathElement>("defs > mask path"));
	for (const corner of corners) corner.style.display = "none";

	// Without the transition of the build, which would hold back each new length.
	for (const { slice } of turns) slice.style.transition = "none";

	const step = (progress: number) => {
		for (const { slice, from, to, circle } of turns) {
			write(slice, [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress], circle);
		}

		turnGaps(state.svg, slices);
	};

	step(0);

	eachFrame(duration, step, () => {
		for (const { slice } of turns) slice.style.removeProperty("transition");
		for (const corner of corners) corner.style.removeProperty("display");
	}, () => state.svg.isConnected);
};
