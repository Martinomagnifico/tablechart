// Where each number goes, for every chart type: the first of its places that covers no point, bar or number placed before it.
// A number with no such place is left out.
import { avoidCollisions, type Box } from "../../js/layout/collision";
import { isInside, type Mark, type Place, type Scene, type Text } from "../scene";
import { boxAt, GAP, leftOut, stepOf } from "./fit";
import { crossesLines, type LinePath, obstaclesOf } from "./obstacles";

export interface PlaceAsk {
	widthOf: (text: Text) => number;
	line: number;

	/** Numbers of a line may cover the columns under it, but not the numbers inside them. */
	overColumns?: boolean;

	/** The lines that a number with a choice keeps clear of; its own line only where its digits would touch it. */
	lines?: LinePath[];

	/** Only the important numbers are asked for, so they go in the order of their importance. */
	onlyKeys?: boolean;

	/** The scene of the whole chart: a number with a choice tries its place beside its point from there first. */
	whole?: Scene | null;
}

// The share of the height of a line of text that its digits take, in the middle.
const DIGITS = 0.7;

// A place that cannot be chosen, outside every frame.
const NOWHERE: Box = [Number.NEGATIVE_INFINITY, 0, 0, 0];

// A number inside a part of a stack is already only there if it fits; one under a line has its places.
const decided = (text: Text): boolean => isInside(text) && !text.places;

const placesOf = (text: Text): Place[] => text.places ?? [{ x: text.x, y: text.y }];

/**
 * The places of numbers with a choice, with the place each had beside its point in `whole` first, if it differs: a number that
 * reads well there does not move sideways because the marks around it changed. Not for numbers that line up, which move together.
 */
const keptPlaces = (numbers: Text[], whole: Scene | null | undefined): Text[] => {
	const offsets = new Map<string, [number, number]>();

	for (const mark of whole?.marks ?? []) {
		if (mark.kind === "text" && mark.places && mark.anchor && mark.opacity > 0) offsets.set(mark.key, [mark.x - mark.anchor[0], mark.y - mark.anchor[1]]);
	}

	return numbers.map((text) => {
		const offset = offsets.get(text.key);
		if (!offset || !text.places || !text.anchor || text.lineUp) return text;
		const kept: Place = { x: text.anchor[0] + offset[0], y: text.anchor[1] + offset[1] };
		const same = (place: Place) => Math.abs(place.x - kept.x) < 0.5 && Math.abs(place.y - kept.y) < 0.5;
		const at = text.places.findIndex(same);
		if (at === 0) return text;
		return { ...text, places: [at > 0 ? text.places[at] : kept, ...text.places.filter((_place, index) => index !== at)] };
	});
};

// The series of a number, from its key such as `value|1|4`; the totals of stacks are a group of their own.
const seriesOf = (mark: Mark): string => (mark.key.startsWith("total|") ? "total" : mark.key.split("|")[1]);

const rankOf = (text: Text): number => text.rank ?? (text.places ? 1 : 0);

/** Numbers with one place first, as they cannot move; then those with a choice by rank, per row, the highest on the page first. */
const byChoice = (first: Text, second: Text): number => {
	if (rankOf(first) !== rankOf(second)) return rankOf(first) - rankOf(second);
	if (!first.places) return 0;
	return first.row - second.row || (first.anchor?.[1] ?? first.y) - (second.anchor?.[1] ?? second.y);
};

// Of the numbers of a crowded series, this many at most are tried, the most important first.
const MOST_TRIED = 120;

// With `auto`, a series whose numbers are wider than their rows, and that has no room for more than this share, shows only the important ones.
const MOST_LEFT_OUT = 0.25;

/** A number of a crowded series: before the others of its kind, by its importance, moved inwards at the edges of the plot; last, over a line. */
const inOrder = (text: Text, left: number, right: number, width: number): Text => {
	const rank = (text.places ? 0.3 : 0) + (text.importance ?? 0) / 1000;
	const inwards = (place: Place): Place => ({ ...place, x: Math.min(Math.max(place.x, left + GAP + width / 2), right - GAP - width / 2) });
	const places = text.places?.map(inwards);
	return { ...text, rank, places: places && [...places, ...places.filter((place) => place.straight).map((place) => ({ ...place, overLine: true }))] };
};

// Numbers with a choice are thinned once more than half of them would touch the next one; the placer finds room for the rest.
const CROWDED = 0.5;

// Numbers of columns and bars have their own heights, so a little room is enough between two.
const SMALL_GAP = 2;

const bySeries = (numbers: Text[]): Map<string, Text[]> => {
	const groups = new Map<string, Text[]>();
	for (const text of numbers) groups.set(seriesOf(text), [...(groups.get(seriesOf(text)) ?? []), text]);
	return groups;
};

/** How much a series has to be thinned: every first, second, third or more; a few tight numbers with a choice do not count. */
const stepIn = (group: Text[], boxOf: (text: Text, place: Place) => Box): number => {
	const choice = group.some((text) => text.places);
	return stepOf(group.map((text) => boxOf(text, placesOf(text)[0])), choice ? CROWDED : 0, choice ? GAP : SMALL_GAP);
};

const isRanked = (group: Text[]): boolean => group.some((text) => text.importance !== undefined);

/** The numbers of a crowded series that are tried, those that are important; of a series without importance, every `stepIn` number. */
const leftOutFirst = (group: Text[], crowded: boolean, step: number): Text[] => {
	if (!isRanked(group)) return group.filter((_text, index) => index % step);
	return crowded ? group.filter(({ importance }) => importance === null || importance === undefined || importance >= MOST_TRIED) : [];
};

/**
 * Each number at its first place that is free, in the order of `byChoice`. Numbers with the same `lineUp` take their second place
 * together, where they can, once one of them cannot have its first.
 */
export const placeNumbers = (scene: Scene, ask: PlaceAsk): Scene => {
	const shown = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.class === "tablechart-value" && mark.opacity > 0 && !decided(mark));
	if (!shown.length) return scene;
	const numbers = keptPlaces(shown, ask.whole);
	const numberOf = new Map<Mark, Text>(shown.map((text, index) => [text, numbers[index]]));

	const boxOf = (text: Text, place: Place): Box => boxAt(place.x, place.y, ask.widthOf(text), ask.line);
	const groups = bySeries(numbers);
	const steps = new Map([...groups].map(([series, group]): [string, number] => [series, stepIn(group, boxOf)]));

	// A number with a choice keeps the room of the thinning from the numbers beside it, and that room from the axes too.
	const plot = scene.plot ?? { left: 0, right: scene.width };
	const between = ([x, , width]: Box): boolean => x >= plot.left + GAP && x + width <= plot.right - GAP;
	// A number reaches a point with its digits, not with the room above and below them in its line height.
	const obstacles = obstaclesOf(scene, !!ask.overColumns, ask.widthOf, ask.line, (ask.line * (1 - DIGITS)) / 2);
	const frame: Box = [0, 0, scene.width, scene.height];

	// A number with a choice does not cross a line with its digits, which leave out the room of the line height.
	const digitsOf = (text: Text, place: Place): Box => boxAt(place.x, place.y, ask.widthOf(text), ask.line * DIGITS);

	const candidateOf = (text: Text, place: Place): Box => {
		if (!text.places) return boxAt(place.x, place.y, ask.widthOf(text) + (text.importance === undefined ? 0 : SMALL_GAP), ask.line);
		const crosses = !place.overLine && !!ask.lines?.length && crossesLines(digitsOf(text, place), ask.lines, Number(seriesOf(text)));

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

	const shownIn = (result: Map<Text, Place | null>): number => [...result.values()].filter(Boolean).length;

	// Numbers with a choice that found no room go first in a second round, so the numbers near them move to their next places instead.
	const twice = (kept: Text[]): Map<Text, Place | null> => {
		const places = placeAll(kept);
		const missing = new Set(kept.filter((text) => text.places && !places.get(text)));
		if (!missing.size) return places;
		const again = placeAll([...kept].sort((first, second) => rankOf(first) - rankOf(second) || Number(!missing.has(first)) - Number(!missing.has(second))));
		return shownIn(again) > shownIn(places) ? again : places;
	};

	// The place of each number; those of a crowded series in the order of their importance. Null for one that is left out.
	const attempt = (crowded: ReadonlySet<string>): Map<string, Place | null> => {
		const out = new Set([...groups].flatMap(([series, group]) => leftOutFirst(group, crowded.has(series), steps.get(series) ?? 1)));
		const ordered = (text: Text): Text => (crowded.has(seriesOf(text)) && isRanked(groups.get(seriesOf(text)) ?? []) ? inOrder(text, plot.left, plot.right, ask.widthOf(text)) : text);
		const found = new Map([...twice(numbers.filter((text) => !out.has(text)).map(ordered).sort(byChoice))].map(([text, place]): [string, Place | null] => [text.key, place]));
		return new Map(numbers.map((text) => [text.key, found.get(text.key) ?? null]));
	};

	const crowded = new Set([...groups].flatMap(([series, group]) => ((steps.get(series) ?? 1) > 1 || (ask.onlyKeys && group.some((text) => text.places)) ? [series] : [])));
	let places = attempt(crowded);
	let keyed: ReadonlySet<string> = crowded;

	// A series that can show only its important numbers does so if it has no room for too many of them.
	const full = [...groups].flatMap(([series, group]) => {
		const missing = group.filter((text) => !places.get(text.key)).length;
		const wide = Math.max(...group.map(ask.widthOf)) > (plot.right - plot.left) / group.length;
		return wide && !crowded.has(series) && group.some((text) => text.importance === null) && missing > group.length * MOST_LEFT_OUT ? [series] : [];
	});

	if (full.length) {
		keyed = new Set([...crowded, ...full]);
		places = attempt(keyed);
	}

	return {
		...scene,
		marks: scene.marks.map((mark): Mark => {
			const text = numberOf.get(mark);
			if (!text) return mark;
			const place = places.get(text.key);
			const own = keyed.has(seriesOf(text)) && text.importance !== undefined ? { keyed: true } : {};
			const halo = place?.overLine ? { halo: 1 } : {};
			return place ? { ...text, ...own, ...halo, x: place.x, y: place.y, anchor: place.anchor ?? text.anchor } : leftOut({ ...text, ...own });
		}),
	};
};
