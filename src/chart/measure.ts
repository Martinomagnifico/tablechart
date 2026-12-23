// The size of a text of a class, such as a name, a number or a label, measured in the layer of the texts: the only place scenes measure text.

// Made when first measured, so the module also loads where there is no page, such as in the tests.
let context: CanvasRenderingContext2D | null | undefined;

// The font of an element, read once per layout: reading the style for each of thousands of names is slow on a phone.
const fonts = new WeakMap<Element, string>();

const fontOf = (element: Element): string => {
	const known = fonts.get(element);
	if (known) return known;

	const style = getComputedStyle(element);
	const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	fonts.set(element, font);
	queueMicrotask(() => fonts.delete(element));
	return font;
};

// A hidden text of each class in the layer of the texts, so a name, a number and a number of the axis each have their own size.
const probes = new WeakMap<Element, Map<string, Element>>();

const probeOf = (layer: Element, className: string): Element => {
	const made = probes.get(layer) ?? new Map<string, Element>();
	probes.set(layer, made);
	let probe = made.get(className);

	if (!probe) {
		probe = document.createElement("span");
		probe.className = `${className} tablechart-probe`;
		probe.setAttribute("aria-hidden", "true");
		layer.append(probe);
		made.set(className, probe);
	}

	return probe;
};

/** The font size of a text of `className`. */
export const textSize = (layer: Element, className: string): number => Number.parseFloat(getComputedStyle(probeOf(layer, className)).fontSize);

/** The height of a line of text of `className`. */
export const textHeight = (layer: Element, className: string): number => textSize(layer, className) * 1.25;

/** The `stroke-dasharray` of a line of `className` in pixels; empty if it is solid. */
export const dashOf = (layer: Element, className: string): number[] => {
	const dash = getComputedStyle(probeOf(layer, className)).strokeDasharray;
	if (!dash || dash === "none") return [];
	return dash.split(/[\s,]+/).map(Number.parseFloat).filter(Number.isFinite);
};

/** The `stroke-width` of a line of `className` in pixels. */
export const strokeWidthOf = (layer: Element, className: string): number => Number.parseFloat(getComputedStyle(probeOf(layer, className)).strokeWidth) || 1;

// The radius of the inside of a "0" per font, as a share of the font size.
const counters = new Map<string, number>();

// Large enough that a share of the size is exact to a tenth of a pixel on a number.
const PROBE_SIZE = 200;

const counterIn = (font: string): number => {
	const canvas = document.createElement("canvas");
	canvas.width = PROBE_SIZE;
	canvas.height = 2 * PROBE_SIZE;
	const drawing = canvas.getContext("2d", { willReadFrequently: true });
	if (!drawing) return 0;

	drawing.font = font;
	drawing.fillText("0", 0, PROBE_SIZE);
	const middle = Math.round(PROBE_SIZE - drawing.measureText("0").actualBoundingBoxAscent / 2);
	const row = drawing.getImageData(0, middle, PROBE_SIZE, 1).data;
	const inked = (pixel: number) => row[4 * pixel + 3] >= 128;

	// Across the middle: past the first stroke, then the empty inside up to the second stroke.
	let pixel = 0;
	while (pixel < PROBE_SIZE && !inked(pixel)) pixel++;
	while (pixel < PROBE_SIZE && inked(pixel)) pixel++;
	const start = pixel;
	while (pixel < PROBE_SIZE && !inked(pixel)) pixel++;
	return pixel < PROBE_SIZE ? (pixel - start) / 2 / PROBE_SIZE : 0;
};

/** How far the middle of a "0" of `className` is from its ink, in em, so a halo of that width fills it. */
export const counterOf = (layer: Element, className: string): number => {
	const style = getComputedStyle(probeOf(layer, className));

	// A chart that is no longer in the page has no font.
	if (!style.fontFamily) return 0;
	const font = `${style.fontStyle} ${style.fontWeight} ${PROBE_SIZE}px ${style.fontFamily}`;
	const known = counters.get(font);
	if (known !== undefined) return known;

	const radius = counterIn(font);

	// A font that is still loading is measured again later.
	if (document.fonts.check(font, "0")) counters.set(font, radius);
	return radius;
};

// Widths measured before, by font and text: a layout measures the same names again on every resize and toggle.
const widths = new Map<string, number>();

/** How wide a text of `className`, such as `tablechart-name`, is in the layer of the texts, without putting it on the page. */
export const textWidth = (text: string, layer: Element, className: string): number => {
	context ??= document.createElement("canvas").getContext("2d");
	if (!context) return text.length * 8;
	const font = fontOf(probeOf(layer, className));
	const key = `${font}|${text}`;
	const known = widths.get(key);
	if (known !== undefined) return known;

	context.font = font;
	const width = context.measureText(text).width;
	widths.set(key, width);
	return width;
};

// A hidden block in the layer of the texts, for a text that wraps, and the heights measured with it.
const heights = new Map<string, number>();
const blocks = new WeakMap<Element, HTMLElement>();

const blockOf = (layer: Element, className: string, text: string, width: number): HTMLElement => {
	let block = blocks.get(layer);

	if (!block) {
		block = document.createElement("div");
		block.setAttribute("aria-hidden", "true");
		layer.append(block);
		blocks.set(layer, block);
	}

	block.className = `${className} tablechart-probe`;
	block.style.setProperty("--_wrap", `${width}px`);
	block.style.removeProperty("--_break");
	block.textContent = text;
	return block;
};

/** The height of a text of `className` that wraps within `width`, as it shows; measured on the page, so only for texts that wrap. */
export const wrappedHeight = (text: string, layer: Element, className: string, width: number): number => {
	const key = `${fontOf(probeOf(layer, className))}|${Math.round(width)}|${text}`;
	const known = heights.get(key);
	if (known !== undefined) return known;
	const height = blockOf(layer, className, text, width).getBoundingClientRect().height / screenScale(layer);
	heights.set(key, height);
	return height;
};

/** Whether a text that wraps within `width` stays inside it: a long word only with a hyphen, where the browser knows the language. */
export const wrapFits = (text: string, layer: Element, className: string, width: number): boolean => {
	const block = blockOf(layer, className, text, width);
	block.style.setProperty("--_break", "normal");
	return block.scrollWidth <= width + 0.5;
};

// One hidden label per layer, so a label is measured with its own font, padding and border.
const labelProbes = new WeakMap<Element, HTMLElement>();

/** How much the page scales the layer, such as a slide in fullscreen: sizes on the screen divided by this are in the chart's own pixels. */
const screenScale = (layer: Element): number => {
	for (let element: Element | null = layer; element instanceof HTMLElement; element = element.parentElement) {
		if (element.offsetWidth > 0) return element.getBoundingClientRect().width / element.offsetWidth || 1;
	}
	return 1;
};

/** The width and height of a label with `markup`, in pixels; `inKey` as in the key under the chart, without its box. */
export const labelSize = (markup: string, layer: Element, kind = "reference", inKey = false): [number, number] => {
	let probe = labelProbes.get(layer);

	if (!probe?.isConnected) {
		probe = document.createElement("div");
		probe.className = "tablechart-badge tablechart-probe";
		layer.append(probe);
		labelProbes.set(layer, probe);
	}

	probe.dataset.kind = kind;
	probe.toggleAttribute("data-key", inKey);
	probe.innerHTML = markup;
	const box = probe.getBoundingClientRect();
	const scale = screenScale(layer);
	return [box.width / scale, box.height / scale];
};

/** The size of the legend, with its squares, gaps and rows, as it shows. */
export const legendSize = (legend: HTMLElement): [number, number] => [legend.offsetWidth, legend.offsetHeight];

/** The height of a line of the text of the layer itself, with its spacing, such as the gap between steps of an axis. */
export const lineHeight = (layer: Element): number => Number.parseFloat(getComputedStyle(layer).fontSize) * 1.3;
