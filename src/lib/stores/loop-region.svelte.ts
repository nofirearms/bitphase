export interface LoopRegion {
	/** Set only when songs have independent orders. */
	songIndex?: number;
	patternId: number;
	startRow: number;
	endRow: number;
}

/** Positions of the order, both ends included. */
export interface OrderRange {
	startIndex: number;
	endIndex: number;
}

export interface LaneOrderRange extends OrderRange {
	/** Set only when songs have independent orders. */
	songIndex?: number;
}

class LoopRegionStore {
	current = $state<LoopRegion | null>(null);
	/** Looped positions of the order. Only one of the two loops exists at a time. */
	orders = $state.raw<LaneOrderRange | null>(null);
	/** Positions picked with Shift in the order list, not looped yet. */
	selection = $state.raw<(LaneOrderRange & { anchor: number }) | null>(null);

	set(region: LoopRegion): void {
		this.current = region;
		this.orders = null;
	}

	clear(): void {
		this.current = null;
		this.orders = null;
		this.selection = null;
	}

	select(anchor: number, head: number, songIndex?: number): void {
		this.selection = {
			songIndex,
			anchor,
			startIndex: Math.min(anchor, head),
			endIndex: Math.max(anchor, head)
		};
	}

	clearSelection(): void {
		this.selection = null;
	}

	/** Turns the selected positions into the loop. Returns false without a selection. */
	loopSelectedOrders(): boolean {
		if (!this.selection) return false;
		const { songIndex, startIndex, endIndex } = this.selection;
		this.current = null;
		this.orders = { songIndex, startIndex, endIndex };
		this.selection = null;
		return true;
	}

	/** The looped positions of this lane, clipped to the length of its order. */
	ordersFor(orderLength: number, songIndex?: number): OrderRange | null {
		const loop = this.orders;
		if (!loop || loop.songIndex !== songIndex || loop.startIndex >= orderLength) return null;
		return { startIndex: loop.startIndex, endIndex: Math.min(loop.endIndex, orderLength - 1) };
	}

	/** Keeps the loop on its patterns when a position is added. */
	orderInserted(index: number, songIndex?: number): void {
		const loop = this.orders;
		if (!loop || loop.songIndex !== songIndex || index > loop.endIndex) return;
		const startIndex = loop.startIndex + (index <= loop.startIndex ? 1 : 0);
		this.orders = { songIndex, startIndex, endIndex: loop.endIndex + 1 };
	}

	orderRemoved(index: number, songIndex?: number): void {
		const loop = this.orders;
		if (!loop || loop.songIndex !== songIndex || index > loop.endIndex) return;
		const startIndex = loop.startIndex - (index < loop.startIndex ? 1 : 0);
		const endIndex = loop.endIndex - 1;
		this.orders = endIndex < startIndex ? null : { songIndex, startIndex, endIndex };
	}

	/** A move across an edge of the loop breaks the range, so it removes the loop. */
	orderMoved(from: number, to: number, songIndex?: number): void {
		const loop = this.orders;
		if (!loop || loop.songIndex !== songIndex) return;
		const side = (index: number) =>
			index < loop.startIndex ? -1 : index > loop.endIndex ? 1 : 0;
		const fromSide = side(from);
		const toSide = side(to);
		if (fromSide === toSide) return;
		if (fromSide !== 0 && toSide !== 0) {
			this.orders = {
				songIndex,
				startIndex: loop.startIndex + fromSide,
				endIndex: loop.endIndex + fromSide
			};
			return;
		}
		this.orders = null;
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
