import { beforeEach, describe, expect, it } from 'vitest';
import { loopRegionStore } from '../../../src/lib/stores/loop-region.svelte';

function loop(from: number, to: number): void {
	loopRegionStore.select(from, to);
	loopRegionStore.loopSelectedOrders();
}

const range = () => loopRegionStore.ordersFor(10);

describe('order loop', () => {
	beforeEach(() => loopRegionStore.clear());

	it('turns a selection made in either direction into the loop', () => {
		loop(4, 2);
		expect(range()).toEqual({ startIndex: 2, endIndex: 4 });
		expect(loopRegionStore.selection).toBeNull();
		expect(loopRegionStore.loopSelectedOrders()).toBe(false);
	});

	it('replaces a row loop and is replaced by one', () => {
		loopRegionStore.set({ patternId: 0, startRow: 0, endRow: 3 });
		loop(1, 2);
		expect(loopRegionStore.current).toBeNull();
		loopRegionStore.set({ patternId: 0, startRow: 0, endRow: 3 });
		expect(range()).toBeNull();
	});

	it('stays on its patterns when positions are added, removed or moved', () => {
		loop(2, 4);
		loopRegionStore.orderInserted(0);
		expect(range()).toEqual({ startIndex: 3, endIndex: 5 });
		loopRegionStore.orderRemoved(4);
		expect(range()).toEqual({ startIndex: 3, endIndex: 4 });
		loopRegionStore.orderMoved(0, 8);
		expect(range()).toEqual({ startIndex: 2, endIndex: 3 });
		loopRegionStore.orderMoved(2, 7);
		expect(range()).toBeNull();
	});
});
