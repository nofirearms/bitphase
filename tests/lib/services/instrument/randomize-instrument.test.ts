import { describe, it, expect } from 'vitest';
import { Instrument } from '../../../../src/lib/models/song';
import { AY_MIXER_MACRO_FIELDS } from '../../../../src/lib/chips/ay/mixer-macros';
import { createDefaultInstrumentMacros } from '../../../../src/lib/chips/base/instrument-macros';
import {
	defaultRandomizeSettings,
	randomizeInstrument
} from '../../../../src/lib/services/instrument/randomize-instrument';

describe('randomizeInstrument', () => {
	const instrument = new Instrument('02', 'Lead', 'ay');
	instrument.macros = createDefaultInstrumentMacros(AY_MIXER_MACRO_FIELDS);
	const settings = defaultRandomizeSettings(AY_MIXER_MACRO_FIELDS);
	settings.steps = 4;
	settings.loop = 9;
	settings.fields.volume = { enabled: true, min: 3, max: 5, chance: 50 };
	settings.fields.toneAdd!.enabled = false;

	const result = randomizeInstrument(instrument, AY_MIXER_MACRO_FIELDS, settings);

	it('fills the chosen parameter inside its range', () => {
		const volume = result.macros!.volume!;
		expect(volume.values).toHaveLength(4);
		expect(volume.values.every((v) => Number(v) >= 3 && Number(v) <= 5)).toBe(true);
		expect(volume.loop).toBe(3);
	});

	it('keeps the other parameters and leaves the original untouched', () => {
		expect(result.macros!.toneAdd!.values.every((v) => v === 0)).toBe(true);
		expect(result.macros!.tone!.values[0]).toBe(true);
		expect(instrument.macros!.volume!.values).toEqual([15]);
	});
});
