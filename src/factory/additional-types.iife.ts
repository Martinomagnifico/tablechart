// For a script tag after the one of the factory: the types are there for `TablechartFactory.initFactory()`.
import { candlestick, divergingFrom, scatter } from "./additional-types";
import type { FactoryType } from "./types/registry";

const factory = (window as unknown as { TablechartFactory: { addType: (name: string, type: FactoryType) => void; typeOf: (name: string) => FactoryType | undefined } }).TablechartFactory;
factory.addType("scatter", scatter);
factory.addType("candlestick", candlestick);
// The diverging chart is the bar chart of the factory with its own stack, so its code is not copied here.
const bar = factory.typeOf("bar");
if (bar) factory.addType("diverging", divergingFrom(bar));
