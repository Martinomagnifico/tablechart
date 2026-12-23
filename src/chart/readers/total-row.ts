// The total of a donut or pie in its table, so screen readers read it with its name, as in the published library.
import type { Config } from "../config";
import { tableOf } from "../shared/table";
import type { Data } from "../data";
import { written } from "../format";

/** The cell the sum goes in: the one with `{total}` in the total row, or that of a row added at the foot; null for a stated total. */
const totalCell = (figure: HTMLElement, config: Config, single: boolean): HTMLTableCellElement | null => {
	const table = tableOf(figure);
	if (!table) return null;
	const stated = table.querySelector<HTMLTableCellElement>('tbody tr[data-kind="total"] td');

	// `data-chart-total` keeps it a sum when the table is read again.
	if (stated) {
		if (!stated.hasAttribute("data-chart-total") && stated.textContent?.trim() !== "{total}") return null;
		stated.setAttribute("data-chart-total", "");
		return stated;
	}

	const made = table.querySelector<HTMLTableCellElement>("tfoot [data-chart-total]");
	if (made) return made;

	// One value is its own total, so a row with the sum would only say it again.
	if (single) return null;

	const row = (table.tFoot ?? table.createTFoot()).insertRow();
	const name = document.createElement("th");
	name.scope = "row";
	name.textContent = config.totallabel;
	const keys = figure.getAttribute("data-chart-keys");
	if (keys && config.langattribute) name.setAttribute(config.langattribute, `${keys}-total`);
	const cell = row.insertCell();
	cell.setAttribute("data-chart-total", "");
	row.prepend(name);
	return cell;
};

/** Writes the sum of the slices that are on in the table. */
export const writeTotal = (figure: HTMLElement, data: Data, off: ReadonlySet<number>, config: Config): void => {
	const cell = totalCell(figure, config, data.series.length < 2);
	if (!cell) return;
	const sum = data.values.reduce((all, values, series) => all + (off.has(series) ? 0 : Math.abs(values[0] ?? 0)), 0);
	const text = written(sum, data.formats[0] ?? { prefix: "", suffix: "", decimals: 0 });

	// Only a new sum, so a script that follows the texts of the table does not hear of it again and again.
	if (cell.textContent !== text) cell.textContent = text;
};
