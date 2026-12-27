import type { Instrument } from '../../models/song';
import type { AudioService } from '../audio/audio-service';
import { applyAyPreviewColumns } from '../../chips/ay/preview-columns';
import { applySaaPreviewColumns } from '../../chips/saa/preview-columns';
import {
	buildPreviewPattern,
	placePreviewNotes,
	previewMacrosReleaseOnKeyUp,
	previewReleaseTailMs
} from '../../chips/base/preview-row-utils';
import { projectStore } from '../../stores/project.svelte';
import { resolveInstrumentChipType } from './instrument-filter';
import { DEFAULT_PREVIEW_SECONDS, normalizeInstrumentPreview } from './instrument-preview';

let stopCurrent: (() => void) | null = null;

export function stopInstrumentPreview(): void {
	stopCurrent?.();
}

/** Plays an instrument with its saved preview settings, then stops by itself. */
export function playInstrumentPreview(audioService: AudioService, instrument: Instrument): void {
	stopInstrumentPreview();
	if (audioService.playing) return;

	const chipType = resolveInstrumentChipType(instrument);
	const index = audioService.chipProcessors.findIndex(
		(processor, i) =>
			processor.chip.type === chipType &&
			processor.isAudioNodeAvailable() &&
			(!projectStore.hasSongBanks || i === projectStore.activeSongIndex)
	);
	const processor = audioService.chipProcessors[index];
	if (!processor) return;

	const schema = processor.chip.schema;
	const preview = normalizeInstrumentPreview(instrument.preview);
	const channelCount = schema.channelLabels.length;
	const pattern = buildPreviewPattern({
		schema,
		instrumentId: instrument.id,
		table: preview?.table ?? '',
		volume: preview?.volume ?? 'F',
		left: preview?.left ?? 'F',
		right: preview?.right ?? 'F',
		noteStrings: placePreviewNotes(
			(preview?.notes ?? ['C-4']).slice(0, channelCount),
			channelCount,
			0
		)
	});
	if (chipType === 'ay') applyAyPreviewColumns(pattern, preview?.columns ?? {});
	if (chipType === 'saa') {
		const { noise = '', envelope = '', clockNote = '' } = preview?.columns ?? {};
		applySaaPreviewColumns(pattern, { noise, envelope, clockNote });
	}

	const settings = audioService.chipSettings.forChip(chipType);
	const stereo = schema.settings?.find((setting) => setting.key === 'stereoLayout');
	const savedStereo = stereo
		? String(settings.get('stereoLayout') ?? stereo.defaultValue ?? 'mono')
		: undefined;
	if (stereo) settings.set('stereoLayout', 'mono');

	audioService.setPreviewActiveForChips([index]);
	processor.playPreviewRow(pattern, 0, instrument);

	let timer = 0;
	const stop = () => {
		clearTimeout(timer);
		stopCurrent = null;
		processor.stopPreviewNote();
		audioService.setPreviewActiveForChips(null);
		if (savedStereo !== undefined) settings.set('stereoLayout', savedStereo);
	};
	const release = () => {
		const macros = Object.values(instrument.macros ?? {});
		const chipTail = processor.chip.releaseTailMs?.(instrument) ?? 0;
		if (chipTail === 0 && !previewMacrosReleaseOnKeyUp(macros)) return stop();
		for (let channel = 0; channel < channelCount; channel++) {
			processor.releasePreviewNote(channel);
		}
		const hz = projectStore.songs[index]?.interruptFrequency || 50;
		timer = window.setTimeout(stop, Math.max(previewReleaseTailMs(macros, hz) ?? 0, chipTail));
	};
	stopCurrent = stop;
	timer = window.setTimeout(release, (preview?.duration ?? DEFAULT_PREVIEW_SECONDS) * 1000);
}
