// What fits: names that would touch are thinned out, and numbers that would cover each other or a point are left out.
import { avoidCollisions, type Box } from "../js/layout/collision";
import type { Mark, Point, Scene, Text } from "./scene";

// The room between two texts, in pixels.
const GAP = 4;

/** Points need this many times their radius between two rows, else they are left out. */
export const POINTS_APART = 3;

const boxOf = (text: Text, width: number, line: number): Box => [text.x - width / 2, text.y - line / 2, width, line];

const pointBox = ({ x, y, size }: Point): Box => [x - size, y - size, size * 2, size * 2];

/** What a number must not cover: the points and bars that can be seen. */
const obstacles = (scene: Scene): Box[] =>
	scene.marks.flatMap((mark): Box[] => {
		if (!mark.opacity) return [];
		if (mark.kind === "point") return [pointBox(mark)];
		return mark.kind === "box" && mark.width > 0 && mark.height > 0 ? [[mark.x, mark.y, mark.width, mark.height]] : [];
	});

// A number inside a part of a stack is already only there if it fits.
const inside = (text: Text): boolean => text.style.includes("--tf-inside");

const seriesOf = (mark: Mark): string => mark.key.split("|")[1];

const leftOut = (text: Text): Text => ({ ...text, opacity: 0 });

// With a little room between two texts, so they do not read as one.
const apart = (first: Box, second: Box): boolean =>
	first[0] + first[2] + GAP <= second[0] ||
	second[0] + second[2] + GAP <= first[0] ||
	first[1] + first[3] <= second[1] ||
	second[1] + second[3] <= first[1];

/** The smallest step, every first, second, third or more of these boxes, at which none overlap. */
const stepOf = (boxes: Box[]): number => {
	let step = 1;
	while (step < boxes.length && boxes.some((box, index) => index >= step && index % step === 0 && !apart(boxes[index - step], box))) step++;
	return step;
};

/** Numbers of a series are thinned until none overlap; then a number stays only where it covers no point, bar or kept number. */
export const leaveOut = (scene: Scene, widthOf: (text: Text) => number, line: number): Scene => {
	const numbers = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.class === "tf-value" && mark.opacity > 0 && !inside(mark));
	if (!numbers.length) return scene;

	const boxes = new Map(numbers.map((text): [Text, Box] => [text, boxOf(text, widthOf(text), line)]));
	const bySeries = new Map<string, Text[]>();

	for (const text of numbers) {
		const group = bySeries.get(seriesOf(text)) ?? [];
		group.push(text);
		bySeries.set(seriesOf(text), group);
	}

	const thinned = new Set<Text>();

	for (const group of bySeries.values()) {
		const step = stepOf(group.map((text) => boxes.get(text) as Box));
		group.forEach((text, index) => index % step && thinned.add(text));
	}

	const kept = numbers.filter((text) => !thinned.has(text));
	const places = avoidCollisions(kept.map((text) => [boxes.get(text) as Box]), obstacles(scene), [0, 0, scene.width, scene.height]);
	const out = new Set([...thinned, ...kept.filter((_text, index) => places[index] === null)]);

	return { ...scene, marks: scene.marks.map((mark) => (mark.kind === "text" && out.has(mark) ? leftOut(mark) : mark)) };
};

/** Names under the rows: if any would touch, every second, third or more is shown, from the first, at the places they have. */
export const thinNames = (names: Text[], widthOf: (text: Text) => number, line: number): Text[] => {
	const step = stepOf(names.map((name) => boxOf(name, widthOf(name), line)));
	return names.map((name, index) => (index % step ? leftOut(name) : name));
};

/** How much smaller texts have to be, all together, to fit in `room`: 1 if they fit, 0 if not even at `least`. */
export const fitOf = (sizes: number[], room: number, least: number): number => {
	const fit = sizes.reduce((smallest, size) => Math.min(smallest, room / size), 1);
	return fit >= least ? fit : 0;
};
