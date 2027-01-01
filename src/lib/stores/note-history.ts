export interface NotePoint {
	time: number;
	/** Frequency in Hz, 0 for noise alone, null for silence. */
	pitch: number | null;
	instrumentId: string | null;
}

/** How much of the past is kept, in milliseconds. */
export const NOTE_HISTORY_MS = 8000;

/** What each channel has been playing, for the note roll. Read at the panel's own pace. */
const channels = new Map<string, NotePoint[]>();
let latest = 0;

export const noteHistory = {
	push(
		chipIndex: number,
		pitches: (number | null)[],
		instrumentIds: (string | null)[],
		time = performance.now()
	): void {
		latest = time;
		pitches.forEach((pitch, index) => {
			const key = `${chipIndex}:${index}`;
			let points = channels.get(key);
			if (!points) channels.set(key, (points = []));
			points.push({ time, pitch, instrumentId: instrumentIds[index] ?? null });
			while (points[0].time < time - NOTE_HISTORY_MS) points.shift();
		});
	},
	/** Keys are `chip:channel`. */
	entries(): Iterable<[string, readonly NotePoint[]]> {
		return channels.entries();
	},
	channels(): Iterable<readonly NotePoint[]> {
		return channels.values();
	},
	/** When the last point arrived. */
	get latest(): number {
		return latest;
	},
	clear(): void {
		channels.clear();
		latest = 0;
	}
};
