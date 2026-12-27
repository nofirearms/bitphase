import { describe, it, expect } from 'vitest';
import { Instrument } from '../../../../src/lib/models/song';
import { cloneInstrument } from '../../../../src/lib/services/instrument/instrument-copy';
import {
	instrumentFromPreset,
	parseInstrumentPreset,
	serializeInstrumentPreset
} from '../../../../src/lib/services/instrument/instrument-preset';
import { normalizeInstrumentPreview } from '../../../../src/lib/services/instrument/instrument-preview';
import { loopRegionStore } from '../../../../src/lib/stores/loop-region.svelte';

const preview = normalizeInstrumentPreview({
	notes: ['D#5'],
	volume: 'C',
	duration: 2,
	columns: { noise: '1F' }
});

function instrumentWithPreview() {
	const instrument = new Instrument('02', 'Snare', 'ay');
	instrument.macros = { volume: { values: [15], loop: 0 } };
	instrument.preview = preview;
	return instrument;
}

describe('instrument preview settings', () => {
	it('survive copying an instrument', () => {
		expect(cloneInstrument(instrumentWithPreview()).preview).toEqual(preview);
	});

	it('survive saving an instrument to JSON and loading it', () => {
		const json = JSON.stringify(serializeInstrumentPreset(instrumentWithPreview()));
		const payload = parseInstrumentPreset(JSON.parse(json));
		expect(instrumentFromPreset(payload!, '03', 'ay').preview).toEqual(preview);
	});

	it('limit the duration', () => {
		expect(normalizeInstrumentPreview({ duration: 500 })?.duration).toBe(30);
		expect(normalizeInstrumentPreview({})?.duration).toBe(1);
	});
});

describe('loop region', () => {
	it('is clipped to the pattern and belongs to one pattern', () => {
		loopRegionStore.set({ patternId: 1, startRow: 4, endRow: 12 });
		expect(loopRegionStore.rowsFor(1, 8)).toEqual({ startRow: 4, endRow: 7 });
		expect(loopRegionStore.rowsFor(2, 8)).toBeNull();
		expect(loopRegionStore.rowsFor(1, 4)).toBeNull();
		loopRegionStore.clear();
	});
});
