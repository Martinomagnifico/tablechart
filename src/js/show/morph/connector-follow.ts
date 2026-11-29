// The connectors of the labels of reference lines follow their lines and labels on each frame of a toggle.
import { REFERENCE_CONNECTOR_CLASS, redrawConnector } from "../../annotations/connectors";
import type { ChartState } from "../../types";
import { eachFrame } from "./animate";

/** Draws each connector again on every frame, and once more at the end, where its line and label then are. */
export const followConnectors = (state: ChartState, duration: number): void => {
	const connectors = Array.from(state.svg.querySelectorAll<SVGPathElement>(`.${REFERENCE_CONNECTOR_CLASS}`));
	if (!connectors.length) return;

	const write = () => {
		for (const connector of connectors) redrawConnector(connector, state.svg, state.plot);
	};

	// At once too, so the first frame does not show them where they end up.
	write();
	eachFrame(duration, write, write, () => state.svg.isConnected);
};
