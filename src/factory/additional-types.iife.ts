// For a script tag after the one of Tablechart: the types are there for `init()`.
import { candlestick, diverging, scatter } from "./additional-types";
import type { FactoryType, TypeOn } from "./types/registry";

type Library = { addType: (name: string, type: FactoryType | TypeOn) => void };

const library = (window as unknown as { Tablechart: Library }).Tablechart;
library.addType("scatter", scatter);
library.addType("candlestick", candlestick);
library.addType("diverging", diverging);
