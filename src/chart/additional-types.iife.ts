// For a script tag after the one of Tablechart: the types are there for `init()`.
import { candlestick, diverging, scatter } from "./additional-types";
import type { ChartType, TypeOn } from "./types/registry";

type Library = { addType: (name: string, type: ChartType | TypeOn) => void };

const library = (window as unknown as { Tablechart: Library }).Tablechart;
library.addType("scatter", scatter);
library.addType("candlestick", candlestick);
library.addType("diverging", diverging);
