import { DEFAULT_COLOR_PALETTE } from './color-palette';
import { instrumentIdToNumber } from './instrument-id';

/** The instrument's own color, or a stable one from the default palette. */
export function instrumentDisplayColor(colors: ReadonlyMap<string, string>, id: string): string {
	return (
		colors.get(id) ??
		DEFAULT_COLOR_PALETTE[instrumentIdToNumber(id) % DEFAULT_COLOR_PALETTE.length]
	);
}
