import { downloadSvg, svg, toSvg } from "./svg";

type Host = {
	toSvg?: typeof toSvg;
	downloadSvg?: typeof downloadSvg;
	useSvg?: (exporter: typeof svg) => void;
};

const target = window as Window & { Tablechart?: Host };
target.Tablechart = { ...target.Tablechart, toSvg, downloadSvg };
target.Tablechart.useSvg?.(svg);
