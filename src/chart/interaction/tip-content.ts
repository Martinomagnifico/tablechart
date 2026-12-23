// What a tooltip shows: the name of the row, a line per value with the key of its series, and the note of the row.
import { lineSample, type Sample } from "../legend";

const TIP_CLASS = "tablechart-tooltip";

/** The key of a series, with its colours read from the chart, as the tooltip is not inside it. */
export interface TipKey {
	sample: Sample;
	color: string;
	border?: string;
	square?: string;
}

export interface TipLine {
	/** The name of the series; empty for a chart with one series. */
	name: string;
	value: string;
	key?: TipKey;

	/** The series of the value, and whether it is the one pointed at, in bold. */
	series?: number;
	focus?: boolean;
}

export interface TipRow {
	title: string;
	lines: TipLine[];
	note?: string;
}

// ---------------------------------------------------------------------------------------------------------------------------------

const keyOf = (key: TipKey): HTMLElement => {
	const node = document.createElement("span");
	node.className = `${TIP_CLASS}-key`;
	node.style.setProperty("--_color", key.color);

	if (key.sample === "box") {
		node.dataset.key = "box";
		if (key.border) node.style.setProperty("--_border", key.border);
		if (key.square) node.style.setProperty("--_square", key.square);
		return node;
	}

	node.dataset.key = "line";
	node.append(lineSample(key.sample));
	return node;
};

const lineOf = (name: string, value: string, title = false, key?: TipKey, focus = false): HTMLElement => {
	const node = document.createElement("div");
	node.className = `${TIP_CLASS}-line`;
	if (focus) node.dataset.focus = "";
	if (key) node.append(keyOf(key));

	const label = document.createElement("span");
	label.className = `${TIP_CLASS}-${title ? "title" : "name"}`;
	label.textContent = name;
	node.append(label);

	if (value) {
		if (name) label.append(":");
		const number = document.createElement("span");
		number.className = `${TIP_CLASS}-value`;
		number.textContent = value;
		node.append(number);
	}

	return node;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** The elements of a tooltip. With one value and no series name, the name of the row and its value share a line. */
export const tipNodes = ({ title, lines, note }: TipRow): Node[] => {
	const single = lines.length === 1 && !lines[0].name;
	// Without a title, such as names with the keys of their groups.
	const head = title ? [lineOf(title, single ? lines[0].value : "", true)] : [];
	const rest = single ? [] : lines.map((line) => lineOf(line.name, line.value, false, line.key, line.focus));
	const noted = note ? [Object.assign(document.createElement("div"), { className: `${TIP_CLASS}-note`, textContent: note })] : [];
	return [...head, ...rest, ...noted];
};
