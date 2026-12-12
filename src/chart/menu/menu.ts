import type { Config, MenuAction, MenuLabels } from "../config";
import { tableOf } from "../shared/table";
import { onSvgReady, svgExporter } from "../svg-hook";
import { downloadCsv, slugOf } from "./csv";

const SVG_NS = "http://www.w3.org/2000/svg";
const ALL_ACTIONS: readonly MenuAction[] = ["table", "csv", "svg", "plot"];

export const DEFAULT_MENU_LABELS: MenuLabels = {
	button: "Chart options",
	showTable: "Show data table",
	hideTable: "Hide data table",
	csv: "Download CSV",
	svg: "Download SVG",
	plot: "Download SVG (chart only)",
};

const isAction = (value: string): value is MenuAction => (ALL_ACTIONS as readonly string[]).includes(value);

/** Resolves the menu actions requested for `figure` via `data-chart-menu` or `config.menu`. */
export const menuActionsOf = (figure: HTMLElement, config: Config): MenuAction[] => {
	const attr = figure.getAttribute("data-chart-menu");
	if (attr === "false") return [];
	if (attr === "" || attr === "true") return [...ALL_ACTIONS];
	if (attr !== null) {
		return attr
			.split(/[\s,]+/)
			.map((token) => token.trim().toLowerCase())
			.filter(isAction);
	}
	if (config.menu === true) return [...ALL_ACTIONS];
	if (Array.isArray(config.menu)) return config.menu.filter(isAction);
	return [];
};

// ---------------------------------------------------------------------------------------------------------------------------------

const dotsIcon = (): SVGSVGElement => {
	const svg = document.createElementNS(SVG_NS, "svg");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("width", "16");
	svg.setAttribute("height", "16");

	for (const cx of [3, 8, 13]) {
		const circle = document.createElementNS(SVG_NS, "circle");
		circle.setAttribute("cx", String(cx));
		circle.setAttribute("cy", "8");
		circle.setAttribute("r", "1.4");
		svg.append(circle);
	}

	return svg;
};

const availableActions = (figure: HTMLElement, requested: MenuAction[]): MenuAction[] => {
	const hasTable = Boolean(tableOf(figure));
	const alwaysTable = figure.getAttribute("data-table") === "always";
	const hasSvg = Boolean(svgExporter());

	return requested.filter((action) => {
		if (action === "table") return hasTable && !alwaysTable;
		if (action === "csv") return hasTable;
		if (action === "svg" || action === "plot") return hasSvg;
		return false;
	});
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Attaches an accessible top-right options dropdown to `figure` when enabled by `data-chart-menu` or `config.menu`. */
export const attachMenu = (figure: HTMLElement, config: Config): (() => void) => {
	const requested = menuActionsOf(figure, config);
	if (!requested.length) return () => {};

	const labels: MenuLabels = { ...DEFAULT_MENU_LABELS, ...config.menulabels };
	let wrapper: HTMLDivElement | null = null;
	let trigger: HTMLButtonElement | null = null;
	let list: HTMLDivElement | null = null;
	let open = false;

	const close = (returnFocus = false): void => {
		if (!open || !trigger || !list) return;
		open = false;
		trigger.setAttribute("aria-expanded", "false");
		list.hidden = true;
		if (returnFocus) trigger.focus();
	};

	const runAction = (action: MenuAction): void => {
		if (action === "table") {
			figure.toggleAttribute("data-menu-table");
		} else if (action === "csv") {
			downloadCsv(figure);
		} else if (action === "svg") {
			svgExporter()?.downloadSvg(figure, undefined, { padding: 12 });
		} else if (action === "plot") {
			svgExporter()?.downloadSvg(figure, `${slugOf(figure)}-chart.svg`, { title: false, background: false, decorative: true });
		}
		close(true);
	};

	const labelOf = (action: MenuAction): string => {
		if (action === "table") return figure.hasAttribute("data-menu-table") ? labels.hideTable : labels.showTable;
		if (action === "csv") return labels.csv;
		if (action === "svg") return labels.svg;
		return labels.plot;
	};

	const fillItems = (): HTMLButtonElement[] => {
		if (!list) return [];
		const actions = availableActions(figure, requested);
		const buttons = actions.map((action) => {
			const item = document.createElement("button");
			item.type = "button";
			item.setAttribute("role", "menuitem");
			item.tabIndex = -1;
			item.dataset.action = action;
			item.textContent = labelOf(action);
			item.addEventListener("click", () => runAction(action));
			return item;
		});
		list.replaceChildren(...buttons);
		return buttons;
	};

	const openMenu = (focus: "first" | "last" | null): void => {
		if (!trigger || !list) return;
		const items = fillItems();
		if (!items.length) return;
		open = true;
		trigger.setAttribute("aria-expanded", "true");
		list.hidden = false;
		if (focus) items[focus === "first" ? 0 : items.length - 1].focus();
	};

	const onOutsideClick = (event: MouseEvent): void => {
		if (open && wrapper && !wrapper.contains(event.target as Node)) close(false);
	};

	const onKeyDown = (event: KeyboardEvent): void => {
		if (!open || !list) return;
		const items = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
		if (!items.length) return;

		// Tab leaves the menu (its items are not in the Tab order), and closes it, also on the way back to the button.
		if (event.key === "Tab") {
			close(false);
			return;
		}

		if (event.key === "Escape") {
			event.preventDefault();
			close(true);
			return;
		}

		const current = items.indexOf(document.activeElement as HTMLButtonElement);
		if (event.key === "ArrowDown") {
			event.preventDefault();
			items[(current + 1) % items.length].focus();
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			items[(current < 0 ? items.length : current) - 1].focus();
		} else if (event.key === "Home") {
			event.preventDefault();
			items[0].focus();
		} else if (event.key === "End") {
			event.preventDefault();
			items[items.length - 1].focus();
		}
	};

	const mount = (): void => {
		if (wrapper || !availableActions(figure, requested).length) return;

		wrapper = document.createElement("div");
		wrapper.className = "tablechart-menu";

		trigger = document.createElement("button");
		trigger.type = "button";
		trigger.className = "tablechart-menu-button";
		trigger.setAttribute("aria-haspopup", "menu");
		trigger.setAttribute("aria-expanded", "false");
		trigger.setAttribute("aria-label", labels.button);
		trigger.append(dotsIcon());

		list = document.createElement("div");
		list.className = "tablechart-menu-list";
		list.setAttribute("role", "menu");
		list.hidden = true;

		trigger.addEventListener("click", (event) => {
			if (open) close(false);
			else openMenu(event.detail === 0 ? "first" : null);
		});

		trigger.addEventListener("keydown", (event) => {
			if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
				event.preventDefault();
				event.stopPropagation();
				openMenu(event.key === "ArrowUp" ? "last" : "first");
			}
		});

		wrapper.addEventListener("keydown", onKeyDown);
		wrapper.addEventListener("focusout", (event) => {
			if (open && wrapper && !wrapper.contains(event.relatedTarget as Node | null)) close(false);
		});

		wrapper.append(trigger, list);
		figure.setAttribute("data-menu", "");
		figure.prepend(wrapper);
		document.addEventListener("click", onOutsideClick);
	};

	mount();
	const stopSvgWatch = onSvgReady(mount);

	return () => {
		stopSvgWatch();
		document.removeEventListener("click", onOutsideClick);
		wrapper?.remove();
		figure.removeAttribute("data-menu");
		figure.removeAttribute("data-menu-table");
	};
};
