import type { Instrument } from '../../models/song';
import { projectStore } from '../../stores/project.svelte';
import type { InstrumentPreview } from './instrument-preview';

export function saveInstrumentPreview(target: Instrument, preview: InstrumentPreview): void {
	const before = projectStore.cloneForHistory(projectStore.instruments);
	projectStore.bankInstruments = projectStore.bankInstruments.map((instrument) =>
		instrument.id === target.id && instrument.songIndex === target.songIndex
			? { ...instrument, preview }
			: instrument
	);
	projectStore.recordHistory(
		{
			type: 'instrument.replace',
			label: `Save preview of instrument ${target.id}`,
			affectedDomains: ['instruments']
		},
		[projectStore.createSetDiff(['instruments'], before, projectStore.instruments)]
	);
}
