// A whole scene lower on the page, such as a bar chart with room above its bars for the labels of reference lines.
import type { Mark, Scene } from "../scene";

const pair = (pair: [number, number] | undefined, by: number): [number, number] | undefined => pair && [pair[0], pair[1] + by];

const shiftMark = (mark: Mark, by: number): Mark => {
	if (mark.kind === "box" || mark.kind === "point") return { ...mark, y: mark.y + by };
	if (mark.kind === "segment") return { ...mark, y1: mark.y1 + by, y2: mark.y2 + by };
	if (mark.kind === "arc") return { ...mark, cy: mark.cy + by };
	if (mark.kind === "run") return { ...mark, tops: mark.tops.map((top) => top + by), bottoms: mark.bottoms?.map((bottom) => bottom + by) ?? null };

	return {
		...mark,
		y: mark.y + by,
		anchor: pair(mark.anchor, by),
		around: pair(mark.around, by),
		clip: mark.clip && [mark.clip[0], mark.clip[1] + by, mark.clip[2], mark.clip[3]],
		places: mark.places?.map((place) => ({ ...place, y: place.y + by, anchor: pair(place.anchor, by) })),
	};
};

/** Every mark `by` pixels lower, in a scene that is that much higher. */
export const shiftScene = (scene: Scene, by: number): Scene => ({
	...scene,
	height: scene.height + by,
	marks: scene.marks.map((mark) => shiftMark(mark, by)),
	plot: scene.plot && { ...scene.plot, top: scene.plot.top + by, bottom: scene.plot.bottom + by },
	// Values up the chart are lower by as much; across it, they stay.
	value:
		scene.value && {
			...scene.value,
			...(scene.value.across ? {} : { atOf: (series: number) => (value: number) => scene.value!.atOf(series)(value) + by }),
			...(scene.value.atY ? { atY: (value: number) => scene.value!.atY!(value) + by } : {}),
		},
});
