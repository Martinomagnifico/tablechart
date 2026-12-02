// Which warnings are on: `data-chart-checks` on the figure first, then the `checks` option, as in the published library.
import type { CheckPart, Config } from "../../js/config";

/** `true`, `false` or an object such as `{ similarcolours: false }`; parts that are not in it are on. */
export const checksOn = (figure: HTMLElement, config: Config, part: CheckPart): boolean => {
	const own = figure.getAttribute("data-chart-checks");
	let value: Config["checks"] = config.checks;

	if (own !== null) {
		try {
			value = own.trim() === "" ? true : JSON.parse(own);
		} catch {
			value = true;
		}
	}

	return typeof value === "boolean" ? value : value[part] !== false;
};
