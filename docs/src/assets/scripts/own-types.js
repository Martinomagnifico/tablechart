// The example types of the page Your own type, for every init() of the docs: a stick and a candy per row.
(() => {
	const lollipop = {
		aspect: 0.5,
		draw: (row, chart) => [
			chart.line(row.x, chart.zero, row.x, chart.y(row.value)),
			chart.circle(row.x, chart.y(row.value), 8),
			chart.number(),
		],
	};

	// The second column is the size of the candy.
	const lollipopSized = {
		aspect: 0.5,
		series: 1,
		draw: (row, chart) => [
			chart.line(row.x, chart.zero, row.x, chart.y(row.value)),
			chart.circle(row.x, chart.y(row.value), chart.size(row.more[0], 20)),
			chart.number(),
		],
	};

	// A larger candy with the number inside, and above it where it does not fit.
	const lollipopInside = {
		aspect: 0.5,
		draw: (row, chart) => [
			chart.line(row.x, chart.zero, row.x, chart.y(row.value)),
			chart.circle(row.x, chart.y(row.value), 14),
			chart.number("inside", "above"),
		],
	};

	// The weight inside the candy where it fits, and the number of trees above it.
	const lollipopTwo = {
		...lollipopSized,
		draw: (row, chart) => [
			chart.line(row.x, chart.zero, row.x, chart.y(row.value)),
			chart.circle(row.x, chart.y(row.value), chart.size(row.more[0], 24)),
			chart.number("above"),
			chart.more(0, "inside"),
		],
	};

	// The same shapes on their side.
	const lollipopAcross = { ...lollipop, across: true, aspect: 0.3 };

	// The tooltip of each row at the top of the plot, so it never covers a stick.
	const lollipopTop = {
		...lollipop,
		pointing: {
			areas: (scene) => {
				const candies = scene.marks.filter((mark) => mark.kind === "point" && mark.opacity > 0);
				return new Map(candies.map((candy) => [candy.row, { left: candy.x, right: candy.x, top: scene.plot.top, bottom: scene.plot.top }]));
			},
		},
	};

	window.docsTypes = { lollipop, "lollipop-sized": lollipopSized, "lollipop-inside": lollipopInside, "lollipop-two": lollipopTwo, "lollipop-across": lollipopAcross, "lollipop-top": lollipopTop };
})();
