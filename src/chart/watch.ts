// What a chart follows on the page: whether it is in view, printing, a new width of its plot, and a new scale of the page.
import { printingNow } from "./chart-settings";

export interface Watchers {
	/** Enough of the chart is in view to build it; or it went out of view, where a move is at its end at once. */
	inView: () => void;
	outOfView: () => void;

	/** Before and after printing; and once the page is laid out for paper, or for the screen again. */
	print: (on: boolean) => void;
	paper: (on: boolean) => void;

	/** The plot has a new width; the window has a new size, such as a slide deck going fullscreen. */
	resized: () => void;
	scaled: () => void;
}

export interface Watch {
	/** Watches the view again, so the chart builds again once it is in view; or no longer, once it has built. */
	again: () => void;
	rest: () => void;
	stop: () => void;
}

export const watch = (figure: HTMLElement, plot: HTMLElement, on: Watchers, threshold: number, view = true): Watch => {
	// It builds with `threshold` of it in view, and only a chart with nothing in view ends its move, not one that just got taller.
	const inView = new IntersectionObserver((entries) => {
		const entry = entries[entries.length - 1];
		if (!entry.isIntersecting) on.outOfView();
		else if (entry.intersectionRatio >= threshold) on.inView();
	}, { threshold: [0, threshold] });

	// A chart taller than about three screens never has 30% of it in view, so it also builds once it reaches the middle of the screen.
	const middle = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && on.inView(), { rootMargin: "-35% 0px -35% 0px" });

	let width = plot.clientWidth;
	let frame = 0;

	// A hidden chart has no width; it keeps its layout until it shows again.
	const changed = () => plot.clientWidth > 0 && plot.clientWidth !== width;

	// On the next frame: a new height from the new layout would otherwise be a resize loop in the same pass.
	const resizer = new ResizeObserver(() => {
		if (!changed() || frame) return;
		frame = requestAnimationFrame(() => {
			frame = 0;
			if (!changed()) return;
			width = plot.clientWidth;
			on.resized();
		});
	});

	const printed = (now: boolean) => {
		printingNow(now);
		on.print(now);
	};
	const [beforePrint, afterPrint] = [() => printed(true), () => printed(false)];

	// Once the page is laid out for paper, the plot has its width there, so the chart is rendered for that width.
	const paper = matchMedia("print");
	const onPaper = (event: MediaQueryListEvent) => on.paper(event.matches);
	const observers = view ? [inView, middle] : [];
	for (const observer of observers) observer.observe(figure);
	resizer.observe(plot);
	window.addEventListener("resize", on.scaled);
	window.addEventListener("beforeprint", beforePrint);
	window.addEventListener("afterprint", afterPrint);
	paper.addEventListener("change", onPaper);

	return {
		again: () => {
			for (const observer of observers) {
				observer.unobserve(figure);
				observer.observe(figure);
			}
		},
		rest: () => {
			for (const observer of observers) observer.unobserve(figure);
		},
		stop: () => {
			cancelAnimationFrame(frame);
			for (const observer of [...observers, resizer]) observer.disconnect();
			window.removeEventListener("resize", on.scaled);
			window.removeEventListener("beforeprint", beforePrint);
			window.removeEventListener("afterprint", afterPrint);
			paper.removeEventListener("change", onPaper);
		},
	};
};
