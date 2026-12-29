import type { Instrument } from '../../models/song';
import {
	alignSharedSequenceMacros,
	clampInstrumentMacroLoop,
	clampMacroValue,
	createDefaultInstrumentMacro,
	groupInstrumentMacroFields,
	resizeInstrumentMacro,
	resolveInstrumentMacros,
	setSharedSequenceLength,
	type InstrumentMacroField,
	type InstrumentMacros,
	type InstrumentMacroValue
} from '../../chips/base/instrument-macros';
import { cloneInstrument } from './instrument-copy';

export interface RandomFieldSetting {
	enabled: boolean;
	min: number;
	max: number;
	/** Percentage of steps that are switched on, for on/off parameters. */
	chance: number;
}

export interface RandomizeSettings {
	steps: number;
	loop: number;
	fields: Record<string, RandomFieldSetting>;
}

// Narrower than the chip limits, so that the first results are still usable sounds.
const SUGGESTED_RANGES: Record<string, [number, number]> = {
	volume: [8, 15],
	toneAdd: [-30, 30],
	envelopeAdd: [-16, 16],
	envelopeShape: [8, 14]
};

export function defaultRandomizeSettings(
	fields: readonly InstrumentMacroField[]
): RandomizeSettings {
	return {
		steps: 8,
		loop: 7,
		fields: Object.fromEntries(
			fields.map((field) => {
				const [min, max] = SUGGESTED_RANGES[field.id] ?? [field.min ?? 0, field.max ?? 15];
				return [
					field.id,
					{
						enabled: field.id === 'volume' || field.id === 'toneAdd',
						min,
						max,
						chance: 50
					}
				];
			})
		)
	};
}

function randomValue(
	field: InstrumentMacroField,
	setting: RandomFieldSetting,
	random: () => number
): InstrumentMacroValue {
	if (field.kind === 'boolean') return random() * 100 < setting.chance;
	const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)]!;
	if (field.kind === 'enum' && field.enumValues?.length) {
		return clampMacroValue(pick(field.enumValues).value, field);
	}
	const low = Math.min(setting.min, setting.max);
	const high = Math.max(setting.min, setting.max);
	const allowed = field.allowedValues?.filter((value) => value >= low && value <= high);
	const value = allowed?.length ? pick(allowed) : low + Math.floor(random() * (high - low + 1));
	return clampMacroValue(value, field);
}

/** A copy of the instrument with the enabled parameters filled with random steps. */
export function randomizeInstrument(
	instrument: Instrument,
	fields: readonly InstrumentMacroField[],
	settings: RandomizeSettings,
	random: () => number = Math.random
): Instrument {
	const steps = Math.max(1, Math.min(64, Math.round(settings.steps) || 1));
	let macros: InstrumentMacros = { ...resolveInstrumentMacros(instrument, fields) };

	for (const group of groupInstrumentMacroFields(fields)) {
		const chosen = group.fields.filter((field) => settings.fields[field.id]?.enabled);
		if (chosen.length === 0) continue;
		// Parameters that share a sequence must all get the same length.
		if (group.shareSequence) macros = setSharedSequenceLength(macros, group.fields, steps);
		for (const field of group.shareSequence ? group.fields : chosen) {
			const current = resizeInstrumentMacro(
				macros[field.id] ?? createDefaultInstrumentMacro(field),
				field,
				steps
			);
			const values = chosen.includes(field)
				? current.values.map(() => randomValue(field, settings.fields[field.id]!, random))
				: current.values;
			macros[field.id] = { values, loop: clampInstrumentMacroLoop(settings.loop, steps) };
		}
	}

	const result = cloneInstrument(instrument);
	result.macros = alignSharedSequenceMacros(macros, fields);
	return result;
}
