// The label of a reference line: its markup with the value filled in, and the parts around its text in square brackets.
import { escaped } from "./label-markup";

// Text in square brackets, without an element in it, so each part of a label is whole markup.
const BRACKETS = /\[([^\]<]*)\]/g;

/** `{value}` gets the value; text in square brackets is left out where two lines meet (`met`), else only the brackets go. */
export const labelText = (text: string, value: string, met: boolean): string =>
	text
		.split("{value}")
		.join(escaped(value))
		.replace(BRACKETS, (_all, inside: string) => (met ? "" : inside));

/** The text before, in and after the first square brackets, with `{value}` filled in; null without brackets. */
export const labelParts = (text: string, value: string): [string, string, string] | null => {
	const filled = text.split("{value}").join(escaped(value));
	const found = new RegExp(BRACKETS.source).exec(filled);
	if (!found) return null;
	const rest = filled.slice(found.index + found[0].length).replace(BRACKETS, "$1");
	return [filled.slice(0, found.index), found[1], rest];
};
