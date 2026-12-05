// A chart inside an element that animates in, such as a panel that opens, builds once that element is far enough in, as in the
// published library: by default halfway (`entrance`, `data-chart-entrance`).
import type { Config } from "../js/config";
import { still } from "./chart-settings";

/** How far an animated parent is in before the chart builds, from 0 to 1: the figure's `data-chart-entrance`, or else the option. */
const entranceOf = (figure: HTMLElement, config: Config): number => {
	const own = Number.parseFloat(figure.dataset.chartEntrance ?? "");
	const share = Number.isFinite(own) ? own : config.entrance;
	return Math.min(Math.max(share, 0), 1);
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The animations of the figure and of the elements around it; one that follows the scroll has no time, and does not count. */
const animationsAround = (figure: HTMLElement): Animation[] => {
	const found: Animation[] = figure.getAnimations().filter((animation) => animation instanceof CSSAnimation);
	for (let parent = figure.parentElement; parent && parent !== document.body; parent = parent.parentElement) found.push(...parent.getAnimations());
	return found;
};

/** How long until every animation around the chart is `share` of the way. */
const timeLeft = (figure: HTMLElement, share: number): number =>
	animationsAround(figure).reduce((left, animation) => {
		const timing = animation.effect?.getComputedTiming();
		const duration = Number(timing?.activeDuration ?? 0);
		if (!timing || !Number.isFinite(duration)) return left;
		return Math.max(left, Number(timing.delay ?? 0) + duration * share - Number(animation.currentTime ?? 0));
	}, 0);

/** The element around the chart with an opacity of 0, which usually animates in later. */
const hiddenAround = (figure: HTMLElement): HTMLElement | null => {
	for (let element: HTMLElement | null = figure; element && element !== document.body; element = element.parentElement) {
		if (getComputedStyle(element).opacity === "0") return element;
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

/** Resolves when the chart can build: once a hidden parent starts to show, and its animation is far enough in. */
export const entered = async (figure: HTMLElement, config: Config): Promise<void> => {
	if (still()) return;
	const hidden = hiddenAround(figure);
	if (hidden) await startOf(hidden);
	await new Promise(requestAnimationFrame);
	const left = timeLeft(figure, entranceOf(figure, config));
	if (left > 0) await wait(left);
};
