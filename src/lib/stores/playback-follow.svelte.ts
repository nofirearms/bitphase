import { playbackStore } from './playback.svelte';

export interface Playhead {
	/** Set only when songs have independent orders. */
	songIndex?: number;
	orderIndex: number;
	patternId: number;
	row: number;
}

const STORAGE_KEY = 'bitphase-follow-playback';

function loadFollow(): boolean {
	try {
		return localStorage.getItem(STORAGE_KEY) !== 'false';
	} catch {
		return true;
	}
}

class PlaybackFollowStore {
	/** When off, the pattern stays put during playback and can be edited. */
	follow = $state(loadFollow());
	/** Where playback is, tracked only while follow is off. */
	playheads = $state.raw<Playhead[]>([]);

	get editLocked(): boolean {
		return playbackStore.isPlaying && this.follow;
	}

	toggle(): void {
		this.follow = !this.follow;
		this.playheads = [];
		try {
			localStorage.setItem(STORAGE_KEY, String(this.follow));
		} catch {
			// The choice just is not remembered.
		}
	}

	setPlayhead(playhead: Playhead): void {
		this.playheads = [
			...this.playheads.filter((item) => item.songIndex !== playhead.songIndex),
			playhead
		];
	}

	playheadFor(songIndex?: number): Playhead | undefined {
		return this.playheads.find((item) => item.songIndex === songIndex);
	}

	clearPlayheads(): void {
		if (this.playheads.length > 0) this.playheads = [];
	}
}

export const playbackFollowStore = new PlaybackFollowStore();
