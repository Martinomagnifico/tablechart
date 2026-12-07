import { CONTROLS_CLASS, SR_CLASS } from "../../js/config";
import { svgEl } from "../../js/draw/svg";

/** The Previous and Next buttons, made with the rest of the text so a translation script finds them. */
export const makeControls = (
	labels: { previous: string; next: string; hint: string },
	keys: { previous: string | null; next: string | null; hint: string | null },
	langattribute: string | false
): HTMLElement => {
	const controls = document.createElement("div");
	controls.className = CONTROLS_CLASS;

	const button = (go: "previous" | "next") => {
		const element = document.createElement("button");
		element.type = "button";
		element.className = `tablechart-${go}`;
		element.dataset.go = go;
		const icon = document.createElement("span");
		icon.className = "tablechart-control-icon";
		icon.setAttribute("aria-hidden", "true");
		const chevron = svgEl("svg", { viewBox: "0 0 16 16", focusable: "false" });
		chevron.appendChild(svgEl("path", { d: go === "next" ? "M6 3l5 5-5 5" : "M10 3L5 8l5 5" }));
		icon.appendChild(chevron);
		const label = document.createElement("span");
		label.className = "tablechart-control-label";
		label.textContent = labels[go];
		const key = keys[go];
		if (key && langattribute) label.setAttribute(langattribute, key);

		// Screen readers hear "Next step of the chart", and know the table itself does not change.
		const hint = document.createElement("span");
		hint.className = SR_CLASS;
		hint.textContent = labels.hint;
		if (keys.hint && langattribute) hint.setAttribute(langattribute, keys.hint);
		element.append(...(go === "next" ? [label, hint, icon] : [icon, label, hint]));
		return element;
	};

	controls.append(button("previous"), button("next"));

	// Quick clicks count as a double or triple click, which would select the chart around the buttons.
	controls.addEventListener("mousedown", (event) => {
		if (event.detail > 1) event.preventDefault();
	});

	return controls;
};
