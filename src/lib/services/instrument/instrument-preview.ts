export interface InstrumentPreview {
	notes: string[];
	table: string;
	volume: string;
	left: string;
	right: string;
	/** Seconds the preview sounds when started from the instrument list. */
	duration: number;
	/** Chip-specific columns such as envelope or noise. */
	columns: Record<string, string>;
}

export const DEFAULT_PREVIEW_SECONDS = 1;

export function clampPreviewSeconds(value: unknown): number {
	const seconds = Number(value);
	if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_PREVIEW_SECONDS;
	return Math.min(30, Math.max(0.1, seconds));
}

export function normalizeInstrumentPreview(value: unknown): InstrumentPreview | undefined {
	if (!value || typeof value !== 'object') return undefined;
	const record = value as Record<string, unknown>;
	const text = (entry: unknown, fallback: string) =>
		typeof entry === 'string' ? entry : fallback;
	const notes = Array.isArray(record.notes)
		? record.notes.filter((note): note is string => typeof note === 'string')
		: [];
	const columns = Object.entries((record.columns ?? {}) as Record<string, unknown>).filter(
		(entry): entry is [string, string] => typeof entry[1] === 'string'
	);
	return {
		notes: notes.length > 0 ? notes : ['C-4'],
		table: text(record.table, ''),
		volume: text(record.volume, 'F'),
		left: text(record.left, 'F'),
		right: text(record.right, 'F'),
		duration: clampPreviewSeconds(record.duration),
		columns: Object.fromEntries(columns)
	};
}
