// Where each number goes, for every chart type: the first of its places that covers no point, bar or number placed before it.
// A number with no such place is left out.
import { avoidCollisions, type Box } from "../layout/collision";
import { isInside, type Mark, type Place, type Scene, type Text } from "../scene";
import { boxAt, GAP, leftOut, SMALL_GAP, stepOf } from "./fit";
import { NOT_KEY } from "../values/importance";
import { crossesLines, type LinePath, obstaclesOf, stretchesOf } from "./obstacles";

export interface PlaceAsk {
	widthOf: (text: Text) => number;
	line: number;

	/** Numbers of a line may cover the columns under it, but not the numbers inside them. */
	overColumns?: boolean;

	/** The lines that a number with a choice keeps clear of; its own line only where its digits would touch it. */
	lines?: LinePath[];

	/** The numbers go in the order of their importance, also where they would fit. */
	inOrder?: boolean;

	/** The scene of the whole chart: a number with a choice tries its place beside its point from there first. */
	whole?: Scene | null;
}

// The share of the height of a line of text that its digits take, in the middle.
const DIGITS = 0.7;

// A place that cannot be chosen, outside every frame.
const NOWHERE: Box = [Number.NEGATIVE_INFINITY, 0, 0, 0];

// A number inside a part of a stack is already only there if it fits; one under a line has its places.
const decided = (text: Text): boolean => isInside(text) && !text.places;

// The rank of a number that keeps its place from the whole chart.
const KEPT_RANK = 0.25;

const rankOf = (text: Text): number => text.rank ?? (text.places ? 1 : 0);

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
		// Placed before the others of its kind, so none of them takes its place.
		const rank = Math.min(rankOf(text), rankOf(text) > 1 ? rankOf(text) : KEPT_RANK);
		if (at === 0) return { ...text, rank };
		return { ...text, rank, places: [at > 0 ? text.places[at] : kept, ...text.places.filter((_place, index) => index !== at)] };
	});
};

// How far a number with one place may move inwards at an edge of the chart, as a share of its width.
const MOST_INWARDS = 0.25;

/** A number with one place that just reaches past an edge, moved inwards so it still shows over its own column. */
const inwards = (text: Text, width: number, frameWidth: number): Text => {
	if (text.places) return text;
	const half = (width + (text.importance === undefined ? 0 : SMALL_GAP)) / 2;
	const x = Math.min(Math.max(text.x, half), frameWidth - half);
	return Math.abs(x - text.x) > width * MOST_INWARDS ? text : { ...text, x };
};

// The series of a number, from its key such as `value|1|4`; the totals of stacks are a group of their own.
const seriesOf = (mark: Mark): string => (mark.key.startsWith("total|") ? "total" : mark.key.split("|")[1]);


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

interface OrderAsk {
	left: number;
	right: number;

	/** The foot of the plot, and the size of the number. */
	foot: number;
	width: number;
	line: number;
}

/** Right and left of its point, at its height or just above the foot of the plot, as for a number at a deep dip. */
const besidePlaces = (text: Text, { foot, width, line }: OrderAsk): Place[] => {
	const straight = text.places?.find((place) => place.straight);
	if (!straight || !text.anchor) return [];
	const [x, y] = text.anchor;
	const away = Math.abs(straight.y - y) - line / 2 + width / 2;
	const height = Math.min(y, foot - (line * DIGITS) / 2);
	return [{ x: x + away, y: height }, { x: x - away, y: height }];
};

/**
 * A number of a crowded series, before the others of its kind, by its importance, and moved inwards at the edges of the plot. A key
 * number can also go beside its point, and last over one line.
 */
const inOrder = (text: Text, ask: OrderAsk): Text => {
	const importance = text.importance ?? 0;
	const rank = (text.places ? 0.3 : 0) + importance / 1000;
	const half = ask.width / 2 + GAP;
	const inwards = (place: Place): Place => ({ ...place, x: Math.min(Math.max(place.x, ask.left + half), ask.right - half) });
	const places = text.places?.map(inwards);
	if (!places || importance >= NOT_KEY) return { ...text, rank, places };
	return { ...text, rank, places: [...places, ...besidePlaces(text, ask), ...places.filter((place) => place.straight).map((place) => ({ ...place, overLine: true }))] };
};

// Numbers with a choice are thinned once more than half of them would touch the next one; the placer finds room for the rest.
const CROWDED = 0.5;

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
	if (!crowded) return [];
	const ranked = group.filter(({ importance }) => typeof importance === "number").sort((first, second) => (first.importance ?? 0) - (second.importance ?? 0));
	const tried = new Set(ranked.slice(0, MOST_TRIED));
	return group.filter((text) => !tried.has(text));
};

/**
 * Each number at its first place that is free, in the order of `byChoice`. Numbers with the same `lineUp` take their second place
 * together, where they can, once one of them cannot have its first.
 */
export const placeNumbers = (scene: Scene, ask: PlaceAsk): Scene => {
	const shown = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.class.split(" ").includes("tablechart-value") && mark.opacity > 0 && !decided(mark));
	if (!shown.length) return scene;
	const numbers = keptPlaces(shown, ask.whole).map((text) => inwards(text, ask.widthOf(text), scene.width));
	const numberOf = new Map<Mark, Text>(shown.map((text, index) => [text, numbers[index]]));

	const boxOf = (text: Text, place: Place): Box => boxAt(place.x, place.y, ask.widthOf(text), ask.line);
	const groups = bySeries(numbers);
	const steps = new Map([...groups].map(([series, group]): [string, number] => [series, stepIn(group, boxOf)]));

	// A number with a choice keeps the room of the thinning from the numbers beside it, and that room from the axes too.
	const plot = scene.plot ?? { left: 0, right: scene.width, bottom: scene.height };
	const between = ([x, , width]: Box): boolean => x >= plot.left + GAP && x + width <= plot.right - GAP;
	// A number reaches a point with its digits, not with the room above and below them in its line height.
	const obstacles = obstaclesOf(scene, !!ask.overColumns, ask.widthOf, ask.line, (ask.line * (1 - DIGITS)) / 2);
	const frame: Box = [0, 0, scene.width, scene.height];

	// A number with a choice does not cross a line with its digits, which leave out the room of the line height.
	const digitsOf = (text: Text, place: Place): Box => boxAt(place.x, place.y, ask.widthOf(text), ask.line * DIGITS);

	// The points of the lines that show, by series, so a number does not go past the point of another series in its row.
	const points = scene.marks.flatMap((mark): [string, number, number][] =>
		mark.kind === "run" && mark.opacity > 0 && mark.source?.series !== undefined ? mark.xs.flatMap((x, row) => (mark.gaps[row] ? [] : [[String(mark.source?.series), x, mark.tops[row]]])) : []
	);

	// Such as 66 above the point of a 70 at the same row: it would read as the number of the higher point.
	const passes = (text: Text, place: Place): boolean => {
		const [x, y] = place.anchor ?? text.anchor ?? [place.x, place.y];
		const own = seriesOf(text);
		return points.some(([series, px, py]) => series !== own && Math.abs(px - x) < 0.5 && (py - y) * (place.y - y) > 0 && Math.abs(py - y) < Math.abs(place.y - y));
	};

	const candidateOf = (text: Text, place: Place): Box => {
		if (!text.places) return boxAt(place.x, place.y, ask.widthOf(text) + (text.importance === undefined ? 0 : SMALL_GAP), ask.line);
		const lines = ask.lines ?? [];
		const digits = digitsOf(text, place);
		const crosses = place.overLine ? stretchesOf(digits, lines) > 1 : crossesLines(digits, lines, Number(seriesOf(text)));

		// Moved to the side, it keeps more room from other numbers across, so it does not read as one of them, and its digits may come close to its point.
		if (crosses || passes(text, place) || !between(boxOf(text, place))) return NOWHERE;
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
		const ordered = (text: Text): Text => (crowded.has(seriesOf(text)) && isRanked(groups.get(seriesOf(text)) ?? []) ? inOrder(text, { left: plot.left, right: plot.right, foot: plot.bottom, width: ask.widthOf(text), line: ask.line }) : text);
		const found = new Map([...twice(numbers.filter((text) => !out.has(text)).map(ordered).sort(byChoice))].map(([text, place]): [string, Place | null] => [text.key, place]));
		return new Map(numbers.map((text) => [text.key, found.get(text.key) ?? null]));
	};

	const crowded = new Set([...groups].flatMap(([series, group]) => ((steps.get(series) ?? 1) > 1 || (ask.inOrder && isRanked(group)) ? [series] : [])));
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
