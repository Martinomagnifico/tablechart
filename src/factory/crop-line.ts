// The line under a chart whose first rows are cropped, as published: a hidden template that a translation script can change,
// and the text filled from it with the number of rows shown and in the table.
import { type Config, CROP_CLASS, CROPTEXT } from "../js/config";

/** The line, hidden until rows are cropped; `kind` picks the text of `croptext` for the type, as published. */
export const cropLineOf = (figure: HTMLElement, kind: string, config: Config): HTMLElement => {
	const line = document.createElement("p");
	line.className = CROP_CLASS;
	line.hidden = true;
	line.setAttribute("aria-hidden", "true");

	const template = document.createElement("span");
	template.dataset.template = "";
	template.hidden = true;
	const asked = config.croptext;
	template.textContent = figure.dataset.chartCroptext ?? (typeof asked === "string" ? asked : (asked[kind] ?? asked.default ?? CROPTEXT));
	const keys = figure.getAttribute("data-chart-keys");
	if (keys && config.langattribute) template.setAttribute(config.langattribute, `${keys}-crop`);

	line.append(template, document.createElement("span"));
	return line;
};

/** Shows the line with its numbers in the language of the page, or hides it if no row is cropped. */
export const fillCropLine = (line: HTMLElement, rows: number, cropped: number, config: Config): void => {
	line.hidden = !cropped;
	const [template, text] = Array.from(line.children) as HTMLElement[];
	const count = (value: number) => new Intl.NumberFormat(config.locale).format(value);
	text.textContent = (template.textContent ?? "").replace("{shown}", count(rows - cropped)).replace("{rows}", count(rows));
};
