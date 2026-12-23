// The icons of the menu button and the reload button.

const SVG_NS = "http://www.w3.org/2000/svg";

const iconBox = (): SVGSVGElement => {
	const svg = document.createElementNS(SVG_NS, "svg");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("width", "16");
	svg.setAttribute("height", "16");
	return svg;
};

export const dotsIcon = (): SVGSVGElement => {
	const svg = iconBox();

	for (const cx of [3, 8, 13]) {
		const circle = document.createElementNS(SVG_NS, "circle");
		circle.setAttribute("cx", String(cx));
		circle.setAttribute("cy", "8");
		circle.setAttribute("r", "1.4");
		svg.append(circle);
	}

	return svg;
};

export const replayIcon = (): SVGSVGElement => {
	const svg = iconBox();
	const path = document.createElementNS(SVG_NS, "path");
	path.setAttribute("d", "M13 8a5 5 0 1 1-1.5-3.6M12 1.8v3h-3");
	path.setAttribute("fill", "none");
	path.setAttribute("stroke", "currentColor");
	path.setAttribute("stroke-width", "1.6");
	path.setAttribute("stroke-linecap", "round");
	path.setAttribute("stroke-linejoin", "round");
	svg.append(path);
	return svg;
};
