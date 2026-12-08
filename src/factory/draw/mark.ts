// A mark of a drawn type, with what every mark needs filled in.
import type { Mark } from "../scene";

type Kind = Mark["kind"];
type Of<K extends Kind> = Extract<Mark, { kind: K }>;

// The class of each kind that has the styles of the built-in types, and the colour of its series.
const CLASSES: Partial<Record<Kind, string>> = { box: "tablechart-bar", point: "tablechart-point", segment: "tablechart-series", text: "tablechart-value" };

/**
 * A mark of `kind` for `series` and `row`, with the key `name|series|row`: so `point` gets the crosshair and `value` counts as a
 * shown number. `fields` has its place.
 */
export const mark = <K extends Kind>(kind: K, name: string, series: number, row: number, fields: Partial<Of<K>>): Of<K> =>
	({
		kind,
		key: `${name}|${series}|${row}`,
		class: CLASSES[kind] ?? "",
		style: "",
		row,
		source: { series, row },
		opacity: 1,
		...(kind === "point" ? { shape: "circle", open: false, size: 4 } : {}),
		...fields,
	}) as Of<K>;
