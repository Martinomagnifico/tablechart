// The label of a reference line: its text with the value filled in, and its size with its padding and border.

/** `{value}` gets the value; text in square brackets is left out where two lines meet (`met`), else only the brackets go. */
export const labelText = (text: string, value: string, met: boolean): string =>
	text
		.split("{value}")
		.join(value)
		.replace(/\[([^\]]*)\]/g, (_all, inside: string) => (met ? "" : inside));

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
