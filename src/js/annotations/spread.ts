// Labels on one row or one side that would touch form groups, each centred on the middle of its lines.

export interface Spreading {
	/** The size of the label along the row: its width in a row, its height at a side. */
	size: number;

	/** Where its line is along the row. */
	at: number;
}

/**
 * The middle of each label, in the order given (sorted by `at`): a group of labels that would touch is centred on the middle of
 * their lines, so each moves as little as it can; a group that meets the next joins it. All stay between `from` and `to`.
 */
export const spreadGroups = (items: Spreading[], gap: number, from: number, to: number): number[] => {
	type Group = { first: number; count: number; start: number; size: number };
	const groups: Group[] = [];

	// Where a group starts: its labels as far from their lines as they are on average, inside the room.
	const settle = (group: Group): void => {
		let offset = 0;
		let sum = 0;

		for (const item of items.slice(group.first, group.first + group.count)) {
			sum += item.at - (offset + item.size / 2);
			offset += item.size + gap;
		}

		group.size = offset - gap;
		group.start = Math.min(Math.max(sum / group.count, from), Math.max(to - group.size, from));
	};

	for (const [index] of items.entries()) {
		const group: Group = { first: index, count: 1, start: 0, size: 0 };
		settle(group);
		groups.push(group);

		// Joined with the group before as long as they touch, and centred again.
		while (groups.length > 1) {
			const before = groups[groups.length - 2];
			const last = groups[groups.length - 1];
			if (before.start + before.size + gap <= last.start) break;
			before.count += last.count;
			groups.pop();
			settle(before);
		}
	}

	return groups.flatMap((group) => {
		let edge = group.start;

		return items.slice(group.first, group.first + group.count).map((item) => {
			const middle = edge + item.size / 2;
			edge += item.size + gap;
			return middle;
		});
	});
};
