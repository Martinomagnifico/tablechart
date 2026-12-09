// Charts in a parent with `data-chart-sequence` build one after the other. `--tablechart-animation-sequence-delay` is a time between
// two starts (`0.3s`), or a share of the build time of the chart before (`1` is once it has finished).
import { cssVar } from "./shared/settings";
import { milliseconds } from "./timing";

const DELAY = 300;

interface Waiting {
	figure: HTMLElement;
	resolve: (wait: number) => void;
}

interface Start {
	figure: HTMLElement;
	at: number;
}

// The charts that came into view in this frame, the charts that wait for their turn, and the last start, by parent.
const pending = new Map<Element, Waiting[]>();
const queues = new Map<Element, Waiting[]>();
const lastStarts = new WeakMap<Element, Start>();

// How long the build of each chart takes, once it has started.
const buildTimes = new WeakMap<HTMLElement, number>();

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The share of the build time of the chart before, if the delay is a number and not a time. */
const shareOf = (parent: Element): number | null => {
	const delay = cssVar(parent, "--tablechart-animation-sequence-delay");
	const share = Number(delay);
	return delay !== "" && Number.isFinite(share) ? Math.max(share, 0) : null;
};

/** The time from one start to the next: a fixed time, or a share of the build time of the chart before. */
const gapAfter = (parent: Element, before: HTMLElement): number => {
	const share = shareOf(parent);
	if (share !== null) return share * (buildTimes.get(before) ?? 0);

	const style = getComputedStyle(parent);
	const delay = cssVar(style, "--tablechart-animation-sequence-delay");
	const speed = Number.parseFloat(cssVar(style, "--tablechart-animation-speed")) || 1;
	return milliseconds(delay, DELAY) / speed;
};

const inPageOrder = (one: Waiting, other: Waiting): number =>
	one.figure.compareDocumentPosition(other.figure) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;

// One chart at a time: the next start is known once the chart before has started, and its build time with it.
const run = async (parent: Element) => {
	const queue = queues.get(parent) ?? [];
	while (queue.length) {
		const one = queue.shift() as Waiting;
		const last = lastStarts.get(parent);
		const now = performance.now();
		const at = last ? Math.max(now, last.at + gapAfter(parent, last.figure)) : now;

		buildTimes.delete(one.figure);
		lastStarts.set(parent, { figure: one.figure, at });
		one.resolve(at - now);

		// A frame after its start, the chart has begun to build, and its build time is known.
		if (queue.length && shareOf(parent)) {
			await wait(at - now);
			await new Promise(requestAnimationFrame);
		}
	}

	queues.delete(parent);
};

// The browser does not tell the charts in page order, so they join the queue once every chart of the frame has asked.
const share = (parent: Element) => {
	const waiting = (pending.get(parent) ?? []).sort(inPageOrder);
	pending.delete(parent);

	const queue = queues.get(parent);
	if (queue) {
		queue.push(...waiting);
		return;
	}

	queues.set(parent, waiting);
	void run(parent);
};

/** The element with `data-chart-sequence` around the chart, if any. */
export const sequenceOf = (figure: HTMLElement): Element | null => figure.parentElement?.closest("[data-chart-sequence]") ?? null;

/** How long the build of a chart that has started takes, in milliseconds, for the chart after it. */
export const builds = (figure: HTMLElement, ms: number) => {
	buildTimes.set(figure, ms);
};

/** How long the chart waits for its turn, in milliseconds; a chart that comes into view well after the one before builds at once. */
export const turnOf = (figure: HTMLElement): Promise<number> => {
	const parent = sequenceOf(figure);
	if (!parent) return Promise.resolve(0);

	return new Promise((resolve) => {
		const waiting = pending.get(parent);
		if (waiting) {
			waiting.push({ figure, resolve });
			return;
		}

		pending.set(parent, [{ figure, resolve }]);
		requestAnimationFrame(() => share(parent));
	});
};
