// A change of the language of the page (`lang` on `html`), or of the text of the table or the annotations of a chart, such as by a
// translation script, renders the chart again with its new texts and the numbers in the new language.
import { tableOf } from "../js/shared/table";

const charts = new Map<HTMLElement, () => void>();
let language: MutationObserver | null = null;

// Two frames later, so a translation script that sets `lang` first has changed the texts by then.
const later = (then: () => void): void => {
	requestAnimationFrame(() => requestAnimationFrame(then));
};

/** Calls `refresh` after such a change, once per frame at most; the function it returns stops it. */
export const followTexts = (figure: HTMLElement, refresh: () => void): (() => void) => {
	let waiting = false;

	const soon = () => {
		if (waiting) return;
		waiting = true;
		later(() => {
			waiting = false;
			if (figure.isConnected) refresh();
		});
	};

	charts.set(figure, soon);

	if (!language) {
		language = new MutationObserver(() => {
			for (const chart of charts.values()) chart();
		});
		language.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
	}

	// Not the sum the chart writes in the table, such as that of a donut.
	const ours = ({ target }: MutationRecord) => (target instanceof Element ? target : target.parentElement)?.closest("[data-chart-total]");
	const texts = new MutationObserver((records) => (records.every(ours) ? undefined : soon()));
	const sources = [tableOf(figure), figure.querySelector(":scope > .chart-annotations")].filter((element): element is HTMLElement => !!element);
	for (const source of sources) texts.observe(source, { characterData: true, childList: true, subtree: true });

	return () => {
		texts.disconnect();
		charts.delete(figure);
		if (charts.size || !language) return;
		language.disconnect();
		language = null;
	};
};
