// A parent that another script animates in can say how far it is with `data-entrance`, as Appearance does (the entrance signal of
// reveal.js-plugintoolkit). The chart then waits for that, and does not need to read the animation.

const SHOWN_EVENT = "entranceshown";

/** Pending, and still to come: hidden or moving. One that is pending but visible and still will never say it is shown (Appearance in speaker view or auto-animate). */
const coming = (element: HTMLElement): boolean =>
	element.dataset.entrance === "pending" && (getComputedStyle(element).opacity === "0" || element.getAnimations().length > 0);

/** The elements around the chart that will animate in and are not far enough in yet. */
export const announcedAround = (figure: HTMLElement): HTMLElement[] => {
	const found: HTMLElement[] = [];
	for (let element: HTMLElement | null = figure; element && element !== document.body; element = element.parentElement) {
		if (coming(element)) found.push(element);
	}

	return found;
};

/** Resolves once none of `elements` is still to come. */
export const announced = (elements: HTMLElement[]): Promise<void> =>
	new Promise((resolve) => {
		const check = () => {
			if (elements.some(coming)) return;
			for (const element of elements) element.removeEventListener(SHOWN_EVENT, check);
			changes.disconnect();
			resolve();
		};

		// Also a change that leaves an element visible and still, such as an auto-animate that takes over.
		const changes = new MutationObserver(() => requestAnimationFrame(check));

		for (const element of elements) {
			element.addEventListener(SHOWN_EVENT, check);
			changes.observe(element, { attributes: true });
		}
	});
