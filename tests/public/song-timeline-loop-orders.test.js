import { describe, expect, it } from 'vitest';
import SongTimeline from '../../public/tracker/song-timeline.js';

function positions(timeline, rows, count) {
	const seen = [];
	for (let i = 0; i < count; i++) {
		seen.push(timeline.currentPatternOrderIndex);
		for (let row = 0; row < rows; row++) timeline.advancePosition(rows);
	}
	return seen;
}

function timelineAt(position) {
	const timeline = new SongTimeline();
	timeline.setPatternOrder([0, 1, 2, 3, 4], 0);
	timeline.setSpeed(1);
	timeline.currentPatternOrderIndex = position;
	return timeline;
}

describe('SongTimeline order loop', () => {
	it('repeats the looped positions and announces the wrap to the prefetch', () => {
		const timeline = timelineAt(1);
		timeline.setLoopOrders({ startIndex: 1, endIndex: 3 });
		expect(timeline.getNextPatternOrderIndex(3)).toBe(1);
		expect(positions(timeline, 4, 7)).toEqual([1, 2, 3, 1, 2, 3, 1]);
	});

	it('plays on after the loop is removed', () => {
		const timeline = timelineAt(1);
		timeline.setLoopOrders({ startIndex: 1, endIndex: 2 });
		timeline.setLoopOrders(null);
		expect(positions(timeline, 4, 4)).toEqual([1, 2, 3, 4]);
	});

	it('starts every pass with the same speed', () => {
		const timeline = timelineAt(0);
		timeline.setLoopOrders({ startIndex: 0, endIndex: 0 });
		timeline.setSpeed(2);
		for (let i = 0; i < 2; i++) timeline.advancePosition(1);
		expect(timeline.currentSpeed).toBe(1);
	});
});

describe('SongTimeline queue', () => {
	it('switches to the queued position when the pattern ends, once', () => {
		const timeline = timelineAt(1);
		timeline.advancePosition(4);
		timeline.setQueue(4);
		expect(positions(timeline, 4, 1)).toEqual([1]);
		timeline.currentRow = 0;
		timeline.currentPatternOrderIndex = 1;
		timeline.setQueue(4);
		expect(positions(timeline, 4, 3)).toEqual([1, 4, 0]);
	});

	it('leaves a row loop at its last row', () => {
		const timeline = timelineAt(1);
		timeline.setLoopRows(1, 0, 1);
		timeline.setQueue(3);
		timeline.advancePosition(8);
		expect(timeline.advancePosition(8)).toBe(true);
		expect(timeline.currentPatternOrderIndex).toBe(3);
		expect(timeline.loopRows).toBeNull();
	});

	it('leaves an order loop', () => {
		const timeline = timelineAt(1);
		timeline.setLoopOrders({ startIndex: 1, endIndex: 2 });
		timeline.setQueue(4);
		expect(positions(timeline, 4, 2)).toEqual([1, 4]);
	});
});
