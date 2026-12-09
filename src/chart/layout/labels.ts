import { type Box } from "./collision";
import { sizeOf } from "./measure";

/** The least gap between a number inside a bar and the end of the bar, as a part of the height of the digits. */
export const END_GAP = 0.75;

/** Pushes items apart where they are closer than `gap`. A group that had to move stays centred on where its items wanted to be. */
export const spread = <T extends { y: number }>(items: T[], gap: number): T[] => {
	items.sort((first, second) => first.y - second.y);
	const groups: { items: T[]; sum: number }[] = [];

	const topOf = (group: { items: T[]; sum: number }) => group.sum / group.items.length - ((group.items.length - 1) * gap) / 2;

	for (const item of items) {
		let group = { items: [item], sum: item.y };

		for (let above = groups.at(-1); above && topOf(above) + above.items.length * gap > topOf(group); above = groups.at(-1)) {
			groups.pop();
			group = { items: [...above.items, ...group.items], sum: above.sum + group.sum };
		}

		groups.push(group);
	}

	for (const group of groups) group.items.forEach((item, index) => (item.y = topOf(group) + index * gap));
	return items;
};

// Where a number is anchored, as a share of its size, by where it is placed.
const ANCHORS: Record<string, [number, number]> = {
	outside: [0.5, 1],
	below: [0.5, 0],
	after: [0, 0.5],
	before: [1, 0.5],
};

/** Where a placed label is, as a box: from its anchor by `data-place`, or else `anchor`, such as [0, 0] for its top left. */
export const boxOf = (label: HTMLElement, unit: number, width: number, height: number, anchor: [number, number] = [0.5, 0.5]): Box => {
	const [ax, ay] = ANCHORS[label.dataset.place ?? ""] ?? anchor;
	const { width: labelWidth, height: labelHeight } = sizeOf(label);

	return [
		(Number.parseFloat(label.style.left) / 100) * width - labelWidth * unit * ax,
		(Number.parseFloat(label.style.top) / 100) * height - labelHeight * unit * ay,
		labelWidth * unit,
		labelHeight * unit,
	];
};

// With a little room between two numbers, so they do not read as one.
const apart = (first: number[], second: number[], gap: number) =>
	first[0] + first[2] + gap <= second[0] ||
	second[0] + second[2] + gap <= first[0] ||
	first[1] + first[3] <= second[1] ||
	second[1] + second[3] <= first[1];

/** The smallest step, every first, second, third or more of these numbers, at which none overlap; 1 if they all fit. */
export const stepOf = (shown: HTMLElement[], unit: number, width: number, height: number): number => {
	if (shown.length < 2) return 1;
	const boxes = shown.map((label) => boxOf(label, unit, width, height));
	const gap = 2 * unit;
	let step = 1;
	while (step < shown.length && boxes.some((box, index) => index >= step && index % step === 0 && !apart(boxes[index - step], box, gap))) step++;
	return step;
};
