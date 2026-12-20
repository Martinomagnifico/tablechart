// Numbers as datasets write them, in full: `1.2e-5` is `0.000012`, and `.5` is `0.5`.

// With more decimals than this, `toFixed` fails in an older browser.
const MOST_DECIMALS = 20;

const EXPONENT = /(-?\d+)(?:[.,](\d*))?e([+-]?\d+)(?!\w)/i;

/** The first number of a text without its exponent, and with a zero before its point; other text stays as it is. */
export const plainNumber = (raw: string): string =>
	raw
		.replace(/^(-?)(?=\.\d)/, (sign) => `${sign}0`)
		.replace(EXPONENT, (_all, whole: string, part: string | undefined, power: string) => {
			// pandas fills the number with zeros: `1.500000e+00`.
			const digits = (part ?? "").replace(/0+$/, "");
			const decimals = Math.max(digits.length - Number(power), 0);
			return Number(`${whole}.${digits}e${power}`).toFixed(Math.min(decimals, MOST_DECIMALS));
		});
