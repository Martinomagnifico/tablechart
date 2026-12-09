// Charts in a `data-chart-group`: the same room under the plots on one line of the page, and with `data-chart-group-scale` one scale.

/** What a chart needs of its own: the lowest and highest value of its scale, and its plot with the room above and below the scale. */
export interface Needs {
	low: number;
	high: number;
	plot: number;
	above: number;
	below: number;
}

export interface Member {
	needs: () => Needs | null;

	/** Makes the chart again if what its group agrees on has changed. */
	follow: () => void;
	plot: HTMLElement;

	/** The bottom of the plot area on the screen, above the names under it; else the bottom of the plot element. */
	foot?: () => number | null;

	/** No names under the plot, as a donut or a bar chart: the charts beside it do not line up with it. */
	apart?: boolean;
}

const members = new WeakMap<HTMLElement, Member>();

export const join = (figure: HTMLElement, member: Member): void => {
	members.set(figure, member);
};

export const leave = (figure: HTMLElement): void => {
	members.delete(figure);
};

// Within a few pixels is the same line of the page.
const SAME_LINE = 4;

interface Group {
	figures: HTMLElement[];
	shared: boolean;
}

/** The charts of the group of `figure`: in the element around them, or in all elements with the same name. */
const groupOf = (figure: HTMLElement): Group | null => {
	const holder = figure.closest<HTMLElement>("[data-chart-group]");
	if (!holder) return null;
	const name = holder.getAttribute("data-chart-group");
	const holders = name ? Array.from(document.querySelectorAll<HTMLElement>(`[data-chart-group="${CSS.escape(name)}"]`)) : [holder];
	const figures = holders.flatMap((one) => (one.matches("figure") ? [one] : Array.from(one.querySelectorAll<HTMLElement>("figure"))));
	return { figures: figures.filter((one) => members.has(one)), shared: holders.some((one) => one.hasAttribute("data-chart-group-scale")) };
};

const memberOf = (figure: HTMLElement): Member => members.get(figure) as Member;

/** The charts on the line of the page of `figure`. */
const onLine = (figure: HTMLElement, figures: HTMLElement[]): HTMLElement[] => {
	const top = figure.getBoundingClientRect().top;
	return figures.filter((one) => Math.abs(one.getBoundingClientRect().top - top) < SAME_LINE);
};

const most = (values: number[]): number => values.reduce((largest, value) => Math.max(largest, value), -Infinity);

/** What the charts of a group with one scale agree on, for `figure`: the scale of all of them, and the sizes of those on its line. */
export const agreedFor = (figure: HTMLElement): Needs | undefined => {
	const group = groupOf(figure);
	if (!group?.shared || !members.has(figure) || group.figures.length < 2) return undefined;

	const found = group.figures.flatMap((one) => {
		const needs = memberOf(one).needs();
		return needs ? [{ one, needs }] : [];
	});
	if (found.length < 2) return undefined;

	const line = new Set(onLine(figure, group.figures));
	const beside = found.flatMap(({ one, needs }) => (line.has(one) ? [needs] : []));
	const sizes = beside.length ? beside : found.map(({ needs }) => needs);

	return {
		low: -most(found.map(({ needs }) => -needs.low)),
		high: most(found.map(({ needs }) => needs.high)),
		plot: most(sizes.map((needs) => needs.plot)),
		above: most(sizes.map((needs) => needs.above)),
		below: most(sizes.map((needs) => needs.below)),
	};
};

/** The other charts of the group follow a chart that has changed. */
export const tellOthers = (figure: HTMLElement): void => {
	const group = groupOf(figure);
	if (group?.shared) for (const one of group.figures) if (one !== figure) memberOf(one).follow();
};

/** The bottom of the last part of a figure that takes room: the plot, the legend, the buttons, a shown table or summary. */
const lastBottom = (figure: HTMLElement): number =>
	most(Array.from(figure.children).flatMap((child) => (getComputedStyle(child).position === "absolute" ? [] : [child.getBoundingClientRect().bottom])));

/** Under the plot of each chart on a line of the page, the same room, so the baselines line up. */
export const lineUp = (figure: HTMLElement): void => {
	const group = groupOf(figure);
	if (!group) return;
	for (const one of group.figures) memberOf(one).plot.style.marginBottom = "";

	const figures = group.figures.filter((one) => !memberOf(one).apart);
	const footOf = (one: HTMLElement) => memberOf(one).foot?.() ?? memberOf(one).plot.getBoundingClientRect().bottom;
	const heights = new Map(figures.map((one): [HTMLElement, number] => [one, lastBottom(one) - footOf(one)]));
	const lines = new Map(figures.map((one): [HTMLElement, HTMLElement[]] => [one, onLine(one, figures)]));

	for (const one of figures) {
		const line = lines.get(one) ?? [];
		const extra = line.length > 1 ? most(line.map((other) => heights.get(other) ?? 0)) - (heights.get(one) ?? 0) : 0;
		if (extra > 0.5) memberOf(one).plot.style.marginBottom = `${Math.round(extra * 100) / 100}px`;
	}
};
