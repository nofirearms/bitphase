export interface QueuedPosition {
	/** Set only when songs have independent orders. */
	songIndex?: number;
	orderIndex: number;
}

/** The order position that playback switches to when the playing pattern ends. */
class PlayQueueStore {
	queued = $state.raw<QueuedPosition | null>(null);

	/** Picking the queued position again cancels it. */
	toggle(orderIndex: number, songIndex?: number): void {
		const same = this.queued?.orderIndex === orderIndex && this.queued.songIndex === songIndex;
		this.queued = same ? null : { songIndex, orderIndex };
	}

	clear(): void {
		this.queued = null;
	}
}

export const playQueueStore = new PlayQueueStore();
