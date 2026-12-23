// The texts of the menu: each in an element with a translation key, made once, so a page translator and a translation script find them.
import type { MenuAction, MenuLabels } from "../config";

export const DEFAULT_MENU_LABELS: MenuLabels = {
	button: "Chart options",
	replay: "Build again",
	showTable: "Show data table",
	hideTable: "Hide data table",
	csv: "Download CSV",
	svg: "Download SVG",
	plot: "Download SVG (chart only)",
};

const KEYS: Record<keyof MenuLabels, string> = {
	button: "tablechart-menu-button",
	replay: "tablechart-menu-replay",
	showTable: "tablechart-menu-show-table",
	hideTable: "tablechart-menu-hide-table",
	csv: "tablechart-menu-csv",
	svg: "tablechart-menu-svg",
	plot: "tablechart-menu-plot",
};

export interface MenuTexts {
	labels: MenuLabels;
	keyAttribute: string | false;
}

/** One label in a span with its translation key. */
export const textOf = (texts: MenuTexts, name: keyof MenuLabels, className?: string): HTMLSpanElement => {
	const span = document.createElement("span");
	span.textContent = texts.labels[name];
	if (className) span.className = className;
	if (texts.keyAttribute) span.setAttribute(texts.keyAttribute, KEYS[name]);
	return span;
};

// The table item has both texts, and CSS shows the one for the state of the table, so no text changes after a translation.
const itemTexts = (texts: MenuTexts, action: MenuAction): HTMLSpanElement[] => {
	if (action === "table") return [textOf(texts, "showTable", "tablechart-menu-show"), textOf(texts, "hideTable", "tablechart-menu-hide")];
	return [textOf(texts, action)];
};

/** A menu item, out of the Tab order, as the arrow keys move between the items. */
export const itemOf = (texts: MenuTexts, action: MenuAction, run: () => void): HTMLButtonElement => {
	const item = document.createElement("button");
	item.type = "button";
	item.setAttribute("role", "menuitem");
	item.tabIndex = -1;
	item.dataset.action = action;
	item.append(...itemTexts(texts, action));
	item.addEventListener("click", run);
	return item;
};
