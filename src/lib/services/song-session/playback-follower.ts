import { PlaybackOrderIndexGate } from '../audio/playback-order-index-gate';
import { PlaybackSeekScheduler } from '../audio/playback-seek-scheduler';
import type { PlaybackFollow } from '../audio/song-transport';

export interface PlaybackFollowerHost {
	/** The position shown to the user, which the follower moves while the song plays. */
	orderIndex: number;
	row: number;
	isPlaying(): boolean;
	/** True while one pattern is looping, so only the row moves. */
	isPatternOnly(): boolean;
	restartPlayback(): void;
	/** True when the shown position stays put and only a playhead moves. */
	freeView?(): boolean;
	showPlayhead?(row: number, orderIndex: number | undefined): void;
}

interface PendingPosition {
	row: number;
	orderIndex: number | undefined;
	timestamp: number;
}

/** Keeps the shown position in step with the audio thread, and restarts playback on a user jump. */
export class PlaybackFollower implements PlaybackFollow {
	private readonly gate = new PlaybackOrderIndexGate();
	private readonly seek = new PlaybackSeekScheduler(() => {
		if (!this.host.isPlaying()) return;
		this.discardPending(this.host.orderIndex);
		this.host.restartPlayback();
	});
	private pending: PendingPosition | null = null;
	private frame: number | null = null;
	private startTime = 0;
	private followedOrderIndex: number;

	constructor(private readonly host: PlaybackFollowerHost) {
		this.followedOrderIndex = host.orderIndex;
	}

	receive(row: number, orderIndex?: number): void {
		if (!this.host.isPlaying() || !this.gate.allows(orderIndex)) return;
		this.pending = { row, orderIndex, timestamp: performance.now() };
		this.frame ??= requestAnimationFrame(() => {
			this.frame = null;
			this.applyPending();
		});
	}

	applyPending(): void {
		this.cancelFrame();
		const pending = this.pending;
		this.pending = null;
		if (!pending || !this.host.isPlaying()) return;
		if (pending.timestamp < this.startTime) return;
		if (!this.gate.consume(pending.orderIndex)) return;

		if (this.host.freeView?.()) {
			this.host.showPlayhead?.(pending.row, pending.orderIndex);
			return;
		}

		this.host.row = pending.row;
		if (pending.orderIndex !== undefined && !this.host.isPatternOnly()) {
			this.host.orderIndex = pending.orderIndex;
			this.followedOrderIndex = pending.orderIndex;
		}
	}

	/** Shows another position that playback went to on its own, without a restart. */
	moveTo(orderIndex: number): void {
		this.followedOrderIndex = orderIndex;
		this.host.orderIndex = orderIndex;
	}

	armAt(orderIndex: number, row: number): void {
		this.followedOrderIndex = orderIndex;
		this.discardPending(orderIndex);
		this.seek.cancel();
		if (this.host.orderIndex !== orderIndex) this.host.orderIndex = orderIndex;
		this.host.row = Math.max(0, row);
	}

	discardPending(pinnedOrderIndex?: number): void {
		this.pending = null;
		this.startTime = performance.now();
		this.cancelFrame();
		// A free view does not move playback, so a pin would only freeze the playhead.
		if (this.host.freeView?.()) this.gate.clear();
		else if (pinnedOrderIndex !== undefined) this.gate.pin(pinnedOrderIndex);
	}

	cancelSeek(): void {
		this.seek.cancel();
	}

	clearGate(): void {
		this.gate.clear();
	}

	/** Call when the user picks an order position. Without `immediate`, quick picks are merged. */
	jumpTo(orderIndex: number, immediate: boolean): void {
		this.discardPending(orderIndex);
		this.followedOrderIndex = orderIndex;
		if (!this.host.isPlaying() || this.host.freeView?.()) return;
		if (immediate) this.seek.flush();
		else this.seek.schedule();
	}

	/** Call when the shown order position or the playing state may have changed. */
	orderIndexChanged(orderIndex: number, playing: boolean): void {
		// Browsing to another pattern must not restart playback when the view is free.
		if (!playing || this.host.freeView?.()) {
			this.followedOrderIndex = orderIndex;
			this.seek.cancel();
			return;
		}
		if (orderIndex === this.followedOrderIndex) return;
		this.discardPending(orderIndex);
		this.host.row = 0;
		this.followedOrderIndex = orderIndex;
		this.seek.schedule();
	}

	dispose(): void {
		this.seek.cancel();
		this.cancelFrame();
		this.pending = null;
	}

	private cancelFrame(): void {
		if (this.frame === null) return;
		cancelAnimationFrame(this.frame);
		this.frame = null;
	}
}
