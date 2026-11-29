// The legend with toggles: a button per series; the last series that is on cannot be turned off.

export const makeLegend = (names: string[], press: (series: number) => void): HTMLElement => {
	const legend = document.createElement("div");
	legend.className = "tf-legend";

	names.forEach((name, series) => {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = name;
		button.setAttribute("aria-pressed", "true");
		button.style.cssText = `--n:${series}; --tf-ink: var(--tablechart-color-${series + 1}, var(--tf-range));`;
		button.addEventListener("click", () => press(series));
		legend.append(button);
	});

	return legend;
};

/** Shows which series are off, and which one is the last that is on. */
export const markLegend = (legend: HTMLElement, off: ReadonlySet<number>): void => {
	const buttons = Array.from(legend.children);
	const last = buttons.length - off.size === 1;

	buttons.forEach((button, series) => {
		button.setAttribute("aria-pressed", String(!off.has(series)));
		button.toggleAttribute("disabled", last && !off.has(series));
	});
};
