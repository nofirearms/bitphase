import { describe, it, expect } from 'vitest';
import SongTimeline from '../../public/tracker/song-timeline.js';

function rowsPlayed(timeline: SongTimeline, ticks: number, patternLength = 8) {
	const rows: number[] = [];
	for (let i = 0; i < ticks; i++) {
		rows.push(timeline.currentRow);
		timeline.advancePosition(patternLength);
	}
	return rows;
}

function loopingTimeline(startRow: number, endRow: number) {
	const timeline = new SongTimeline();
	timeline.setPatternOrder([0, 1]);
	timeline.setSpeed(1);
	timeline.currentRow = startRow;
	timeline.setLoopRows(0, startRow, endRow);
	return timeline;
}

describe('SongTimeline row loop', () => {
	it('repeats the selected rows', () => {
		expect(rowsPlayed(loopingTimeline(2, 4), 7)).toEqual([2, 3, 4, 2, 3, 4, 2]);
	});

	it('stays in the pattern when the loop ends on its last row', () => {
		const timeline = loopingTimeline(6, 7);
		expect(rowsPlayed(timeline, 5)).toEqual([6, 7, 6, 7, 6]);
		expect(timeline.currentPatternOrderIndex).toBe(0);
	});

	it('restores the starting speed on each pass', () => {
		const timeline = loopingTimeline(0, 1);
		timeline.advancePosition(8);
		timeline.setSpeed(3);
		for (let i = 0; i < 3; i++) timeline.advancePosition(8);
		expect(timeline.currentRow).toBe(0);
		expect(timeline.currentSpeed).toBe(1);
	});

	it('is cleared by reset', () => {
		const timeline = loopingTimeline(2, 4);
		timeline.reset();
		expect(timeline.loopRows).toBeNull();
	});
});
