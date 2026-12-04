// Labels in one row or column that would touch move apart, each group centred on its lines, between two ends.

export interface Spread {
	/** Where its line is, along the row or column, and the size of the label there. */
	at: number;
	size: number;
}

interface Group {
	members: number[];
	start: number;
	length: number;
}

const endOf = (group: Group): number => group.start + group.length;

/** The middle of each label, in the order of `items`: as near its line as it can be, `gap` apart, from `low` to `high`. */
export const spreadOut = (items: Spread[], gap: number, low: number, high: number): number[] => {
	const order = items.map((_item, index) => index).sort((first, second) => items[first].at - items[second].at);
	const groups: Group[] = [];

	const fit = (group: Group): void => {
		const centre = group.members.reduce((sum, index) => sum + items[index].at, 0) / group.members.length;
		group.start = Math.min(Math.max(centre - group.length / 2, low), high - group.length);
	};

	for (const index of order) {
		const group = { members: [index], start: 0, length: items[index].size };
		fit(group);
		groups.push(group);

		// A group that touches the one before it joins it, and the two are centred together.
		while (groups.length > 1 && endOf(groups[groups.length - 2]) + gap > groups[groups.length - 1].start) {
			const last = groups.pop() as Group;
			const before = groups[groups.length - 1];
			before.members.push(...last.members);
			before.length += gap + last.length;
			fit(before);
		}
	}

	const middles: number[] = [];

	for (const group of groups) {
		let start = group.start;

		for (const index of group.members) {
			middles[index] = start + items[index].size / 2;
			start += items[index].size + gap;
		}
	}

	return middles;
};
