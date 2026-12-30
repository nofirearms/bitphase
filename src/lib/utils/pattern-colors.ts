/**
 * Pattern colors are kept by pattern number. Older projects kept them by position in the
 * order (`patternOrderColors`), so those are moved to the pattern at each position.
 */
export function readPatternColors(
	saved: unknown,
	savedByPosition: unknown,
	patternOrder: readonly number[]
): Record<number, string> {
	const source = saved ?? savedByPosition;
	if (typeof source !== 'object' || source === null) return {};
	const colors: Record<number, string> = {};
	for (const [key, color] of Object.entries(source)) {
		const id = saved ? Number(key) : patternOrder[Number(key)];
		if (typeof color === 'string' && Number.isInteger(id)) colors[id] ??= color;
	}
	return colors;
}
