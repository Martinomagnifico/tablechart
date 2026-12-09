// On paper, Chrome makes a picture of each `<pattern>`. For print, the tiles are drawn as vectors over each mark, clipped to it.
const NS = "http://www.w3.org/2000/svg";
const PAPER = "data-paper-pattern";

// The `--_pattern-N` of each drawing while it is printed, to put back after.
const saved = new WeakMap<SVGSVGElement, [string, string][]>();

const make = (name: string, attributes: Record<string, string | number>): SVGElement => {
	const element = document.createElementNS(NS, name);
	for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
	element.setAttribute(PAPER, "");
	return element;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Puts the `--_pattern-N` back on the drawing, so the marks have their `<pattern>` fills again. */
const restore = (svg: SVGSVGElement): void => {
	for (const added of svg.querySelectorAll(`[${PAPER}]`)) added.remove();
	for (const [name, value] of saved.get(svg) ?? []) svg.style.setProperty(name, value);
	saved.delete(svg);
};

/** One tile of a pattern as a symbol, which cuts off what goes past its edge, as the pattern does. */
const tileOf = (svg: SVGSVGElement, pattern: SVGPatternElement, defs: Element): { id: string; size: number } => {
	const id = `${pattern.id}-paper`;
	const size = Number(pattern.getAttribute("width"));

	if (!svg.getElementById(id)) {
		const symbol = make("symbol", { id, viewBox: `0 0 ${size} ${size}` });
		symbol.innerHTML = pattern.innerHTML;
		defs.append(symbol);
	}

	return { id, size };
};

/** The tiles over one mark, on the grid of the pattern, clipped to the mark; its border goes on top again. */
const coverMark = (mark: SVGGraphicsElement, tile: { id: string; size: number }, defs: Element, index: number): void => {
	const box = mark.getBBox();
	if (!box.width || !box.height) return;

	const clipId = `${tile.id}-clip-${index}`;
	const clip = make("clipPath", { id: clipId });
	const shape = mark.cloneNode(false) as SVGElement;
	shape.removeAttribute("id");
	clip.append(shape);
	defs.append(clip);

	const style = getComputedStyle(mark);
	const group = make("g", { "clip-path": `url(#${clipId})`, opacity: style.opacity });
	const { size } = tile;

	for (let y = Math.floor(box.y / size) * size; y < box.y + box.height; y += size) {
		for (let x = Math.floor(box.x / size) * size; x < box.x + box.width; x += size) {
			group.append(make("use", { href: `#${tile.id}`, x, y, width: size, height: size }));
		}
	}

	mark.after(group);

	if (style.stroke === "none" || !Number.parseFloat(style.strokeWidth)) return;
	const border = mark.cloneNode(false) as SVGElement;
	border.removeAttribute("id");
	border.setAttribute(PAPER, "");
	border.style.fill = "none";
	group.after(border);
};

/**
 * With `on`, the marks with a pattern get their plain colour, with the tiles of the pattern over them as vectors; without, the
 * `<pattern>` fills come back.
 */
export const paperPatterns = (svg: SVGSVGElement, on: boolean): void => {
	restore(svg);
	if (!on) return;

	// Its own defs: the drawing makes the defs of the chart again on each layout.
	const defs = make("defs", {});
	svg.append(defs);

	// Which marks have a pattern, read before the plain colours take their place.
	const covered: [SVGGraphicsElement, SVGPatternElement][] = [];

	for (const mark of svg.querySelectorAll<SVGGraphicsElement>(":scope > [data-series]")) {
		const style = getComputedStyle(mark);
		const id = /url\("?#([^")]+)"?\)/.exec(style.fill)?.[1];
		const pattern = id ? svg.getElementById(id) : null;
		if (pattern instanceof SVGPatternElement && style.visibility !== "hidden" && Number(style.opacity) > 0) covered.push([mark, pattern]);
	}

	const names = Array.from(svg.style).filter((name) => name.startsWith("--_pattern-"));
	saved.set(svg, names.map((name) => [name, svg.style.getPropertyValue(name)]));
	for (const name of names) svg.style.removeProperty(name);

	covered.forEach(([mark, pattern], index) => coverMark(mark, tileOf(svg, pattern, defs), defs, index));
};
