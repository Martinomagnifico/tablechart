import type { Config, MenuAction } from "../config";
import { tableOf } from "../shared/table";
import { onSvgReady, svgExporter } from "../svg-hook";
import { downloadCsv, slugOf } from "./csv";
import { dotsIcon, replayIcon } from "./icons";
import { DEFAULT_MENU_LABELS, itemOf, type MenuTexts, textOf } from "./items";

const ALL_ACTIONS: readonly MenuAction[] = ["table", "csv", "svg", "plot"];
// `replay` only comes when asked for by name, so `data-chart-menu` without a list keeps the same menu.
const KNOWN_ACTIONS: readonly MenuAction[] = ["replay", ...ALL_ACTIONS];

const isAction = (value: string): value is MenuAction => (KNOWN_ACTIONS as readonly string[]).includes(value);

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

const availableActions = (figure: HTMLElement, requested: MenuAction[]): MenuAction[] => {
	const hasTable = Boolean(tableOf(figure));
	const alwaysTable = figure.getAttribute("data-table") === "always";
	const hasSvg = Boolean(svgExporter());
	const ordered = requested.includes("replay") ? ["replay" as const, ...requested.filter((action) => action !== "replay")] : requested;

	return ordered.filter((action) => {
		if (action === "replay") return true;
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

	const texts: MenuTexts = { labels: { ...DEFAULT_MENU_LABELS, ...config.menulabels }, keyAttribute: config.langattribute };
	let wrapper: HTMLDivElement | null = null;
	let trigger: HTMLButtonElement | null = null;
	let list: HTMLDivElement | null = null;
	let open = false;
	let alone = false;

	const close = (returnFocus = false): void => {
		if (!open || !trigger || !list) return;
		open = false;
		trigger.setAttribute("aria-expanded", "false");
		list.hidden = true;
		if (returnFocus) trigger.focus();
	};

	const runAction = (action: MenuAction): void => {
		if (action === "replay") {
			figure.tablechart?.replay();
		} else if (action === "table") {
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

	const itemsOf = (): HTMLButtonElement[] => Array.from(list?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);

	// Only when the actions change (SVG after `useSvg()`), so translated items stay as they are.
	const fillItems = (): void => {
		const actions = availableActions(figure, requested);
		if (!list || actions.join() === itemsOf().map((item) => item.dataset.action).join()) return;
		list.replaceChildren(...actions.map((action) => itemOf(texts, action, () => runAction(action))));
	};

	const openMenu = (focus: "first" | "last" | null): void => {
		if (!trigger || !list) return;
		const items = itemsOf();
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
		const items = itemsOf();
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

	// With `replay` as the only action, the button builds the chart again at once, without a menu.
	const mountReplay = (): void => {
		wrapper = document.createElement("div");
		wrapper.className = "tablechart-menu";

		const button = document.createElement("button");
		button.type = "button";
		button.className = "tablechart-menu-button";
		button.append(replayIcon(), textOf(texts, "replay", "tablechart-sr"));
		button.addEventListener("click", () => figure.tablechart?.replay());

		wrapper.append(button);
		figure.setAttribute("data-menu", "");
		figure.prepend(wrapper);
	};

	const unmount = (): void => {
		close(false);
		document.removeEventListener("click", onOutsideClick);
		wrapper?.remove();
		wrapper = trigger = list = null;
	};

	const mount = (): void => {
		const actions = availableActions(figure, requested);
		const replayOnly = actions.length === 1 && actions[0] === "replay";
		if (wrapper && replayOnly === alone) return fillItems();
		unmount();
		alone = replayOnly;
		if (!actions.length) return;
		if (alone) return mountReplay();

		wrapper = document.createElement("div");
		wrapper.className = "tablechart-menu";

		trigger = document.createElement("button");
		trigger.type = "button";
		trigger.className = "tablechart-menu-button";
		trigger.setAttribute("aria-haspopup", "menu");
		trigger.setAttribute("aria-expanded", "false");
		trigger.append(dotsIcon(), textOf(texts, "button", "tablechart-sr"));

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
		fillItems();
		figure.setAttribute("data-menu", "");
		figure.prepend(wrapper);
		document.addEventListener("click", onOutsideClick);
	};

	mount();
	const stopSvgWatch = onSvgReady(mount);

	return () => {
		stopSvgWatch();
		unmount();
		figure.removeAttribute("data-menu");
		figure.removeAttribute("data-menu-table");
	};
};
