// Places on whole pixels of the screen, so a 1px border is as sharp and as wide on every column, also in a scaled slide deck.

export interface Snap {
	x: (value: number) => number;
	y: (value: number) => number;

	/** The scale of the drawing on the screen, to see if it changed since. */
	scale: number;
}

/** From the place and scale of the drawing on the screen; none before it is in the page. */
export const snapOf = (svg: SVGSVGElement): Snap | undefined => {
	const matrix = svg.isConnected ? svg.getScreenCTM() : null;
	if (!matrix?.a || !matrix.d) return undefined;
	const ratio = window.devicePixelRatio || 1;
	const along = (scale: number, offset: number) => (value: number) => (Math.round((scale * value + offset) * ratio) / ratio - offset) / scale;
	return { x: along(matrix.a, matrix.e), y: along(matrix.d, matrix.f), scale: matrix.a };
};
