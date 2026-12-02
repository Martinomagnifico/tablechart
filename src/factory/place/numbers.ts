// Where each number goes, for every chart type: the first of its places that covers no point, bar or number placed before it.
// A number with no such place is left out.
import { avoidCollisions, type Box } from "../../js/layout/collision";
import type { Mark, Place, Scene, Text } from "../scene";
import { boxAt, GAP, leftOut, stepOf } from "./fit";
import { crossesLines, type LinePath, obstaclesOf } from "./obstacles";

export interface PlaceAsk {
	widthOf: (text: Text) => number;
	line: number;

	/** Numbers of a line may cover the columns under it, but not the numbers inside them. */
	overColumns?: boolean;

	/** The lines that a number with a choice keeps clear of; its own line only where its digits would touch it. */
	lines?: LinePath[];
}

// The share of the height of a line of text that its digits take, in the middle.
const DIGITS = 0.7;

// A place that cannot be chosen, outside every frame.
const NOWHERE: Box = [Number.NEGATIVE_INFINITY, 0, 0, 0];

// A number inside a part of a stack is already only there if it fits; one under a line has its places.
const inside = (text: Text): boolean => text.style.includes("--tf-inside");
const decided = (text: Text): boolean => inside(text) && !text.places;

const placesOf = (text: Text): Place[] => text.places ?? [{ x: text.x, y: text.y }];

// The series of a number, from its key such as `value|1|4`; the totals of stacks are a group of their own.
const seriesOf = (mark: Mark): string => (mark.key.startsWith("total|") ? "total" : mark.key.split("|")[1]);

const rankOf = (text: Text): number => text.rank ?? (text.places ? 1 : 0);

/** Numbers with one place first, as they cannot move; then those with a choice by rank, per row, the highest on the page first. */
const byChoice = (first: Text, second: Text): number => {
	if (rankOf(first) !== rankOf(second)) return rankOf(first) - rankOf(second);
	if (!first.places) return 0;
	return first.row - second.row || (first.anchor?.[1] ?? first.y) - (second.anchor?.[1] ?? second.y);
};

// Numbers with a choice are thinned once more than half of them would touch the next one; the placer finds room for the rest.
const CROWDED = 0.5;

/**
 * Every `stepOf` number of a series, from the first, if its numbers would touch at their first places. Numbers with a choice are
 * thinned only where many would touch, as on a long table, so a few tight ones do not cost half of the numbers.
 */
const thinned = (numbers: Text[], boxOf: (text: Text, place: Place) => Box): Set<Text> => {
	const bySeries = new Map<string, Text[]>();
	for (const text of numbers) bySeries.set(seriesOf(text), [...(bySeries.get(seriesOf(text)) ?? []), text]);
	const out = new Set<Text>();

	for (const group of bySeries.values()) {
		const step = stepOf(group.map((text) => boxOf(text, placesOf(text)[0])), group.some((text) => text.places) ? CROWDED : 0);
		group.forEach((text, index) => index % step && out.add(text));
	}

	return out;
};

/**
 * Each number at its first place that is free, in the order of `byChoice`. Numbers with the same `lineUp` take their second place
 * together, where they can, once one of them cannot have its first.
 */
export const placeNumbers = (scene: Scene, ask: PlaceAsk): Scene => {
	const numbers = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.class === "tf-value" && mark.opacity > 0 && !decided(mark));
	if (!numbers.length) return scene;

	const boxOf = (text: Text, place: Place): Box => boxAt(place.x, place.y, ask.widthOf(text), ask.line);
	const out = thinned(numbers, boxOf);

	// A number with a choice keeps the room of the thinning from the numbers beside it, and that room from the axes too.
	const plot = scene.plot ?? { left: 0, right: scene.width };
	const between = ([x, , width]: Box): boolean => x >= plot.left + GAP && x + width <= plot.right - GAP;
	const kept = numbers.filter((text) => !out.has(text)).sort(byChoice);
	// A number reaches a point with its digits, not with the room above and below them in its line height.
	const obstacles = obstaclesOf(scene, !!ask.overColumns, ask.widthOf, ask.line, (ask.line * (1 - DIGITS)) / 2);
	const frame: Box = [0, 0, scene.width, scene.height];

	// A number with a choice does not cross a line with its digits, which leave out the room of the line height.
	const digitsOf = (text: Text, place: Place): Box => boxAt(place.x, place.y, ask.widthOf(text), ask.line * DIGITS);

	const candidateOf = (text: Text, place: Place): Box => {
		if (!text.places) return boxOf(text, place);
		const crosses = !!ask.lines?.length && crossesLines(digitsOf(text, place), ask.lines, Number(seriesOf(text)));

		// Moved to the side, it keeps more room from other numbers across, so it does not read as one of them, and its digits may come close to its point.
		if (crosses || !between(boxOf(text, place))) return NOWHERE;
		return place.aside ? boxAt(place.x, place.y, ask.widthOf(text) + ask.line, ask.line * DIGITS) : boxAt(place.x, place.y, ask.widthOf(text) + GAP, ask.line);
	};

	// Each number of `order` at its first free place; numbers that line up take their second place together once one cannot have its first.
	const placeAll = (order: Text[]): Map<Text, Place | null> => {
		const choose = (second: ReadonlySet<string>): (Place | null)[] => {
			const orders = order.map((text) => {
				const places = placesOf(text);
				return text.lineUp && second.has(text.lineUp) && places.length > 1 ? [places[1], places[0], ...places.slice(2)] : places;
			});
			const chosen = avoidCollisions(order.map((text, index) => orders[index].map((place) => candidateOf(text, place))), obstacles, frame);
			return chosen.map((pick, index) => (pick === null ? null : orders[index][pick]));
		};

		const first = choose(new Set());
		const moved = new Set(order.flatMap((text, index) => (text.lineUp && first[index] !== placesOf(text)[0] ? [text.lineUp] : [])));
		const chosen = moved.size ? choose(moved) : first;
		return new Map(order.map((text, index) => [text, chosen[index]]));
	};

	// Numbers with a choice that found no room go first in a second round, so the numbers near them move to their next places instead.
	const shownIn = (result: Map<Text, Place | null>): number => [...result.values()].filter(Boolean).length;
	let places = placeAll(kept);
	const missing = new Set(kept.filter((text) => text.places && !places.get(text)));

	if (missing.size) {
		const again = placeAll([...kept].sort((first, second) => rankOf(first) - rankOf(second) || Number(!missing.has(first)) - Number(!missing.has(second))));
		if (shownIn(again) > shownIn(places)) places = again;
	}

	return {
		...scene,
		marks: scene.marks.map((mark): Mark => {
			if (mark.kind !== "text" || (!out.has(mark) && !places.has(mark))) return mark;
			const place = places.get(mark);
			return place ? { ...mark, x: place.x, y: place.y, anchor: place.anchor ?? mark.anchor } : leftOut(mark);
		}),
	};
};
