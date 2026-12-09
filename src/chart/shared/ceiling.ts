// The ceiling of a chart: the most its plot may be high to fit in its box, in layout pixels. It is set by `fitIn`, never by CSS.

const ceilings = new WeakMap<HTMLElement, number>();

export const ceilingOf = (figure: HTMLElement): number | undefined => ceilings.get(figure);

export const setCeiling = (figure: HTMLElement, pixels: number | null): void => {
	if (pixels === null) ceilings.delete(figure);
	else ceilings.set(figure, pixels);
};
