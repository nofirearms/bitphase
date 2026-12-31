import type { PatternConverter } from '../../chips/base/adapter';
import type { GenericPattern } from '../../models/song/generic';

/**
 * Muted cells are "commented out": their values move to `row.muted` and the cells
 * themselves stay empty. Playback, exports and other versions of the tracker only read
 * the cells, so they never see a muted value.
 */
export type MutedValues = Record<string, unknown>;

export interface CellAddress {
	row: number;
	/** -1 for a column shared by all channels. */
	channelIndex: number;
	fieldKey: string;
}

type Cells = Record<string, unknown>;

function emptyValue(fieldKey: string, value: unknown): unknown {
	if (typeof value === 'string') return fieldKey === 'note' ? '---' : '';
	return typeof value === 'number' ? 0 : null;
}

export function isEmptyCellValue(value: unknown): boolean {
	if (value === null || value === undefined || value === 0 || value === '') return true;
	if (value === '---') return true;
	if (typeof value !== 'object') return false;
	const { effect, delay, parameter, tableIndex } = value as Cells;
	return !effect && !delay && !parameter && tableIndex === undefined;
}

export function genericRowAt(
	generic: GenericPattern,
	{ row, channelIndex }: { row: number; channelIndex: number }
): Cells | undefined {
	return (channelIndex < 0 ? generic.patternRows[row] : generic.channels[channelIndex]?.rows[row]) as
		| Cells
		| undefined;
}

export function mutedOf(row: unknown): MutedValues | undefined {
	return (row as Cells | undefined)?.muted as MutedValues | undefined;
}

export function dropMutedValue(row: Cells, fieldKey: string): boolean {
	const muted = mutedOf(row);
	if (!muted || !(fieldKey in muted)) return false;
	const { [fieldKey]: _dropped, ...rest } = muted;
	if (Object.keys(rest).length) row.muted = rest;
	else delete row.muted;
	return true;
}

/** Mutes the cells if any of them holds something, and otherwise brings them back. */
export function toggleMutedCells(generic: GenericPattern, cells: CellAddress[]): boolean {
	const found = cells.flatMap((cell) => {
		const row = genericRowAt(generic, cell);
		return row ? [{ row, key: cell.fieldKey }] : [];
	});
	const active = found.filter(({ row, key }) => !isEmptyCellValue(row[key]));

	if (active.length) {
		for (const { row, key } of active) {
			const value = row[key];
			// The same field can be listed once per character.
			if (isEmptyCellValue(value)) continue;
			row.muted = { ...mutedOf(row), [key]: value };
			row[key] = emptyValue(key, value);
		}
		return true;
	}

	let changed = false;
	for (const { row, key } of found) {
		const muted = mutedOf(row);
		if (!muted || !(key in muted)) continue;
		row[key] = muted[key];
		dropMutedValue(row, key);
		changed = true;
	}
	return changed;
}

/** A value typed over a muted one replaces it for good. */
function stillHidden(row: Cells): MutedValues | undefined {
	const muted = mutedOf(row);
	if (!muted) return undefined;
	const kept = Object.entries(muted).filter(([key]) => isEmptyCellValue(row[key]));
	return kept.length ? Object.fromEntries(kept) : undefined;
}

function setMuted(target: unknown, muted: MutedValues | undefined): void {
	if (!target) return;
	if (muted) (target as Cells).muted = muted;
	else delete (target as Cells).muted;
}

/** Makes a chip's converter carry muted values through every edit. */
export function keepMutedCells<T extends PatternConverter>(converter: T): T {
	const toGeneric = converter.toGeneric.bind(converter);
	const fromGeneric = converter.fromGeneric.bind(converter);

	converter.toGeneric = (pattern) => {
		const generic = toGeneric(pattern);
		pattern.patternRows.forEach((row, index) => {
			setMuted(generic.patternRows[index], mutedOf(row));
		});
		pattern.channels.forEach((channel, channelIndex) => {
			channel.rows.forEach((row, index) => {
				setMuted(generic.channels[channelIndex]?.rows[index], mutedOf(row));
			});
		});
		return generic;
	};

	converter.fromGeneric = (generic) => {
		const pattern = fromGeneric(generic);
		generic.patternRows.forEach((row, index) => {
			setMuted(pattern.patternRows[index], stillHidden(row as Cells));
		});
		generic.channels.forEach((channel, channelIndex) => {
			channel.rows.forEach((row, index) => {
				setMuted(pattern.channels[channelIndex]?.rows[index], stillHidden(row as Cells));
			});
		});
		return pattern;
	};

	return converter;
}
