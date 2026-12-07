// Which warnings and contrast fixes are on: the attribute of the figure first, then the option, as in the published library.
import { AUTOCONTRAST_PARTS, type CheckPart, type Config } from "../../js/config";

/** `true`, `false` or an object such as `{ similarcolours: false }` from `attribute`, else `option`; parts that are not in it are on. */
const partOn = (figure: HTMLElement, attribute: string, option: boolean | Record<string, boolean | undefined>, part: string): boolean => {
	const own = figure.getAttribute(attribute);
	let value = option;

	if (own !== null) {
		try {
			value = own.trim() === "" ? true : JSON.parse(own);
		} catch {
			value = true;
		}
	}

	return typeof value === "boolean" ? value : value[part] !== false;
};

export const checksOn = (figure: HTMLElement, config: Config, part: CheckPart): boolean => partOn(figure, "data-chart-checks", config.checks, part);

/** `data-autocontrast` with the parts that are off, from `data-chart-autocontrast` or the `autocontrast` option. */
export const markAutocontrast = (figure: HTMLElement, config: Config): void => {
	const off = AUTOCONTRAST_PARTS.filter((part) => !partOn(figure, "data-chart-autocontrast", config.autocontrast, part));
	if (off.length) figure.setAttribute("data-autocontrast", off.join(" "));
	else figure.removeAttribute("data-autocontrast");
};
