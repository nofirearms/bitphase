import type { Pattern } from '../models/song';
import { Cache } from '../utils/memoize';
import {
	applyInstrumentColorsToSegments,
	createInstrumentCarryLookup
} from './instrument-pattern-colors';
import type {
	PatternEditorTextParser,
	FieldSegment,
	CellPosition
} from './pattern-editor-text-parser';

export function segmentKey(segments: readonly FieldSegment[]): string {
	return segments
		.map(({ start, end, color, fieldKey }) => `${start},${end},${color},${fieldKey}`)
		.join(';');
}

/** Readable on light and dark themes, and unlike any field color. */
const MUTED_COLOR = '#7a7a7a';

interface GridRow {
	rowString: string;
	segments: FieldSegment[];
	segmentKey: string;
	cellPositions: CellPosition[];
}

// Keep only static row content here. Selection, ghost opacity and mutes change independently.
export function createPatternGridRows(
	order: readonly number[],
	patterns: readonly Pattern[],
	colors: ReadonlyMap<string, string>,
	parser: Pick<PatternEditorTextParser, 'parseRowString' | 'getCellPositions'>,
	format: (pattern: Pattern, row: number) => string,
	/** The row with its muted values filled in, or null when it has none. */
	formatMuted?: (pattern: Pattern, row: number) => string | null
) {
	const rows = new Cache<string, GridRow>(256);
	const carry = colors.size
		? createInstrumentCarryLookup(order, (id) => patterns.find((pattern) => pattern.id === id))
		: null;

	return (pattern: Pattern, orderIndex: number, row: number): GridRow => {
		// Repeated patterns can inherit different instruments from their predecessors.
		const key = `${orderIndex}:${pattern.id}:${row}`;
		const cached = rows.get(key);
		if (cached) return cached;

		const liveString = format(pattern, row);
		const rowString = formatMuted?.(pattern, row) ?? liveString;
		const parsed = parser.parseRowString(rowString, row);
		const colored = carry
			? applyInstrumentColorsToSegments(
					parsed,
					rowString,
					colors,
					carry.idsAt(orderIndex, row)
				)
			: parsed;
		// Fields that only show a muted value are gray.
		const segments =
			rowString === liveString
				? colored
				: colored.map((segment) =>
						rowString.slice(segment.start, segment.end) ===
						liveString.slice(segment.start, segment.end)
							? segment
							: { ...segment, color: MUTED_COLOR }
					);
		const result = {
			rowString,
			segments,
			segmentKey: segmentKey(segments),
			cellPositions: parser.getCellPositions(rowString, row)
		};
		rows.set(key, result);
		return result;
	};
}
