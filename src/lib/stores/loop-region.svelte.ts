export interface LoopRegion {
	/** Set only when songs have independent orders. */
	songIndex?: number;
	patternId: number;
	startRow: number;
	endRow: number;
}

class LoopRegionStore {
	current = $state<LoopRegion | null>(null);

	set(region: LoopRegion): void {
		this.current = region;
	}

	clear(): void {
		this.current = null;
	}

	/** Rows of the loop inside this pattern, clipped to its length. */
	rowsFor(
		patternId: number,
		patternLength: number,
		songIndex?: number
	): { startRow: number; endRow: number } | null {
		const region = this.current;
		if (!region || region.patternId !== patternId) return null;
		if (region.songIndex !== songIndex || region.startRow >= patternLength) return null;
		return { startRow: region.startRow, endRow: Math.min(region.endRow, patternLength - 1) };
	}
}

export const loopRegionStore = new LoopRegionStore();
