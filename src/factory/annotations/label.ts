// The label of a reference line: its text with the value filled in, and its size with its padding and border.

/** `{value}` gets the value; text in square brackets is left out where two lines meet (`met`), else only the brackets go. */
export const labelText = (text: string, value: string, met: boolean): string =>
	text
		.split("{value}")
		.join(value)
		.replace(/\[([^\]]*)\]/g, (_all, inside: string) => (met ? "" : inside));

/** The text before, in and after the first square brackets, with `{value}` filled in; null without brackets. */
export const labelParts = (text: string, value: string): [string, string, string] | null => {
	const filled = text.split("{value}").join(value);
	const found = /\[([^\]]*)\]/.exec(filled);
	if (!found) return null;
	const rest = filled.slice(found.index + found[0].length).replace(/\[([^\]]*)\]/g, "$1");
	return [filled.slice(0, found.index), found[1], rest];
};

// One hidden label per layer, so a label is measured with its own font, padding and border.
const probes = new WeakMap<Element, HTMLElement>();

/** The width and height of a label with `text`, in pixels. */
export const labelSize = (text: string, layer: Element): [number, number] => {
	let probe = probes.get(layer);

	if (!probe?.isConnected) {
		probe = document.createElement("div");
		probe.className = "tablechart-badge tablechart-probe";
		probe.dataset.kind = "reference";
		layer.append(probe);
		probes.set(layer, probe);
	}

	probe.textContent = text;
	const box = probe.getBoundingClientRect();
	return [box.width, box.height];
};
