// A chart inside an element that animates in, such as a panel that opens, builds once that element is far enough in: by default
// halfway, or at the element's `data-entrance-at`.
import { type Config, SHOWN_CLASS } from "./config";
import { still } from "./chart-settings";
import { announced, announcedAround } from "./entrance-signal";
import { sequenceOf, turnOf } from "./sequence";

/** How far an animated element is in before the chart builds, from 0 to 1: its `data-entrance-at`, or else the option. */
const entranceOf = (element: Element | null, config: Config): number => {
	const asked = element instanceof HTMLElement ? Number.parseFloat(element.dataset.entranceAt ?? "") : Number.NaN;
	const share = Number.isFinite(asked) ? asked : config.entrance;
	return Math.min(Math.max(share, 0), 1);
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The animations of the figure and of the elements around it; one that follows the scroll has no time, and does not count. */
const animationsAround = (figure: HTMLElement): Animation[] => {
	// The fallback of a chart in a sequence (in tablechart.css) is not an entrance.
	const found: Animation[] = figure.getAnimations().filter((animation) => animation instanceof CSSAnimation && animation.animationName !== "tablechart-sequence-fallback");
	for (let parent = figure.parentElement; parent && parent !== document.body; parent = parent.parentElement) found.push(...parent.getAnimations());
	return found;
};

/** How long until every animation around the chart is far enough, each by the share of the element it moves. */
const timeLeft = (figure: HTMLElement, config: Config): number =>
	animationsAround(figure).reduce((left, animation) => {
		const timing = animation.effect?.getComputedTiming();
		const duration = Number(timing?.activeDuration ?? 0);
		if (!timing || !Number.isFinite(duration)) return left;
		const share = entranceOf((animation.effect as KeyframeEffect).target, config);
		return Math.max(left, Number(timing.delay ?? 0) + duration * share - Number(animation.currentTime ?? 0));
	}, 0);

/** The element around the chart with an opacity of 0, which usually animates in later; a chart that waits for its turn does not count. */
const hiddenAround = (figure: HTMLElement): HTMLElement | null => {
	const queued = !figure.classList.contains(SHOWN_CLASS) && sequenceOf(figure);
	const from = queued ? figure.parentElement : figure;
	for (let element: HTMLElement | null = from; element && element !== document.body; element = element.parentElement) {
		// One that is already animating in is timed by its animation.
		if (getComputedStyle(element).opacity === "0" && !element.getAnimations().length) return element;
	}

	return null;
};

/** Resolves when the element starts an animation or a transition, or becomes visible without one. */
const startOf = (element: HTMLElement): Promise<void> =>
	new Promise((resolve) => {
		const events = ["animationstart", "transitionrun"];

		const done = () => {
			for (const name of events) document.removeEventListener(name, started, true);
			changes.disconnect();
			resolve();
		};

		const started = (event: Event) => {
			if (event.target instanceof Node && event.target.contains(element)) done();
		};

		// Also a transition that starts with the change, where a browser does not send `transitionrun`.
		const changes = new MutationObserver(() => {
			if (getComputedStyle(element).opacity !== "0" || element.getAnimations().length) done();
		});

		for (const name of events) document.addEventListener(name, started, true);
		changes.observe(element, { attributes: true, attributeFilter: ["class", "style"] });
	});

/** Resolves once a hidden parent starts to show, and its animation is far enough in. */
const animatedIn = async (figure: HTMLElement, config: Config): Promise<void> => {
	const hidden = hiddenAround(figure);
	if (hidden) await startOf(hidden);
	await new Promise(requestAnimationFrame);
	const left = timeLeft(figure, config);
	if (left > 0) await wait(left);
};

/** Resolves when the chart can build: once a parent that animates in is far enough in, and it is its turn. */
export const entered = async (figure: HTMLElement, config: Config): Promise<void> => {
	if (still()) return;
	const pending = announcedAround(figure);
	if (pending.length) await announced(pending);
	else await animatedIn(figure, config);
	const turn = await turnOf(figure);
	if (turn > 0) await wait(turn);
};
