<script lang="ts">
	import type { Chip } from '../types';
	import type { Pattern } from '../../models/song';
	import { createChipPreviewPlayground } from '../base/preview-playground.svelte';
	import { parseClampedHex, sanitizeHexInput } from '../base/preview-row-utils';
	import { tableTerm } from './pt3-names';
	import { applyAyPreviewColumns } from './preview-columns';
	import {
		clampPianoEffectInput,
		PIANO_EFFECT_INPUT_LENGTH
	} from '../../services/piano-roll/piano-effect-input';
	import PreviewSaveControls from '../base/PreviewSaveControls.svelte';
	import { projectStore } from '../../stores/project.svelte';
	import { instrumentIdLabel } from '../../utils/instrument-id';
	import { editorStateStore } from '../../stores/editor-state.svelte';
	import { playbackStore } from '../../stores/playback.svelte';
	import {
		formatNoteFromEnum,
		midiNoteToNoteString,
		nearestOctave
	} from '../../utils/note-utils';
	import { PatternNoteInput } from '../../services/pattern/editing/pattern-note-input';
	import {
		envelopePeriodToNoteString,
		noteStringToEnvelopePeriod
	} from '../../utils/envelope-note-conversion';
	import IconCarbonPlay from '~icons/carbon/play';
	import IconCarbonPauseFilled from '~icons/carbon/pause-filled';
	import { IconButton } from '../../components/IconButton';

	let {
		chip,
		instrumentId = '01',
		tuningTable = [],
		channelIndex = 0,
		channelLabels
	}: {
		chip: Chip;
		instrumentId?: string;
		tuningTable?: number[];
		channelIndex?: number;
		channelLabels?: string[];
	} = $props();

	let envelopePeriod = $state(0);
	let noiseValue = $state('00');
	let envelopeShape = $state('');
	/** A channel command, typed as in the pattern editor. */
	let effect = $state('');
	let envelopeInputEl: HTMLDivElement | null = $state(null);
	let envelopeHexInput = $state('0000');
	let envelopeHexFocused = $state(false);

	const envelopeAsNote = $derived(editorStateStore.envelopeAsNote);
	const canEnvelopeAsNote = $derived(envelopeAsNote && tuningTable.length > 0);
	const envelopeHexValue = $derived(
		(envelopePeriod >>> 0).toString(16).toUpperCase().padStart(4, '0')
	);
	const envelopeDisplayValue = $derived(
		canEnvelopeAsNote
			? (envelopePeriodToNoteString(envelopePeriod, tuningTable) ?? envelopeHexValue)
			: envelopeHexValue
	);

	function previewColumns() {
		return {
			envelope: envelopeHexValue,
			noise: noiseValue,
			shape: envelopeShape,
			effect
		};
	}

	function decoratePreviewPattern(pattern: Pattern) {
		applyAyPreviewColumns(pattern, previewColumns());
	}

	function setPreviewColumns(columns: Record<string, string>) {
		envelopePeriod = parseClampedHex(columns.envelope ?? '', 4, 0xffff);
		envelopeHexInput = columns.envelope ?? '0000';
		noiseValue = columns.noise ?? '00';
		envelopeShape = columns.shape ?? '';
		effect = columns.effect ?? '';
	}

	function handleMidiNote(midiNote: number, velocity: number): boolean {
		const envelopeFocused =
			canEnvelopeAsNote && envelopeInputEl && document.activeElement === envelopeInputEl;
		if (!envelopeFocused) return false;
		if (velocity <= 0) return true;
		const noteStr = midiNoteToNoteString(midiNote);
		if (!noteStr) return true;
		const period = noteStringToEnvelopePeriod(noteStr, tuningTable, editorStateStore.octave);
		envelopePeriod = Math.max(0, Math.min(0xffff, period));
		return true;
	}

	const playground = createChipPreviewPlayground({
		getChip: () => chip,
		getInstrumentId: () => instrumentId,
		getPreviewChannelIndex: () => channelIndex,
		getPreviewChannelLabels: () => channelLabels,
		decoratePreviewPattern,
		getColumns: previewColumns,
		setColumns: setPreviewColumns,
		onMidiNote: handleMidiNote
	});

	function clampEnvelopePeriod() {
		envelopePeriod = Math.max(0, Math.min(0xffff, envelopePeriod));
		envelopeHexInput = envelopeHexValue;
	}

	function clampNoiseValue() {
		noiseValue = sanitizeHexInput(noiseValue, 2).padStart(2, '0') || '00';
	}

	function clampEnvelopeShape() {
		envelopeShape = sanitizeHexInput(envelopeShape, 1);
	}

	function handleEnvelopeNoteKeyDown(event: KeyboardEvent) {
		if (playbackStore.isPlaying || !canEnvelopeAsNote) return;
		event.preventDefault();
		const key = event.key;
		const keyLower = key.toLowerCase();
		let noteStr: string;
		const pianoNote = PatternNoteInput.mapKeyboardCodeToNote(event.code);
		if (pianoNote) {
			noteStr = formatNoteFromEnum(pianoNote.noteName, pianoNote.octave);
		} else if (keyLower === 'a') {
			envelopePeriod = 0;
			return;
		} else {
			const letterNote = PatternNoteInput.getLetterNote(key);
			if (!letterNote) return;
			const octave = nearestOctave(editorStateStore.octave);
			noteStr = formatNoteFromEnum(letterNote, octave);
		}
		const period = noteStringToEnvelopePeriod(noteStr, tuningTable, editorStateStore.octave);
		envelopePeriod = Math.max(0, Math.min(0xffff, period));
	}
</script>

<div class="flex flex-col gap-2">
	<div
		class="flex items-center gap-1.5 text-xs text-[var(--color-app-text-muted)]"
		role="group"
		aria-label="Preview playground">
		<IconButton
			variant="primary"
			size="sm"
			title={playground.playButtonTitle}
			disabled={playground.playDisabled}
			onclick={playground.togglePreviewPlaying}>
			{#if playground.isPreviewPlaying}
				<IconCarbonPauseFilled class="h-3.5 w-3.5" />
			{:else}
				<IconCarbonPlay class="h-3.5 w-3.5" />
			{/if}
		</IconButton>
		<span>Preview playground</span>
		<PreviewSaveControls {playground} />
	</div>
	<div class="flex flex-wrap items-end gap-3 font-mono text-xs">
		<div class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Inst</span>
			<div
				class="flex h-7 pointer-coarse:h-9 w-8 items-center rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 uppercase"
				title="Current instrument (select in Instruments panel)">
				{instrumentIdLabel(instrumentId, projectStore.pt3Mode)}
			</div>
		</div>
		<label class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Envelope</span>
			{#if canEnvelopeAsNote}
				<div
					bind:this={envelopeInputEl}
					class="flex h-7 pointer-coarse:h-9 w-14 items-center rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 font-mono uppercase focus:border-[var(--color-app-primary)] focus:outline-none {playground.isDisabled
						? 'pointer-events-none cursor-not-allowed opacity-50'
						: ''}"
					role="textbox"
					tabindex={playground.isDisabled ? -1 : 0}
					aria-label="Envelope as note (keyboard: piano keys or letters)"
					title="Envelope as note. Piano: Z–P, Q–I; A = OFF; letters = note with current octave."
					onmousedown={playground.ensureMidiAccess}
					onclick={() => envelopeInputEl?.focus()}
					onkeydown={handleEnvelopeNoteKeyDown}>
					{envelopePeriod === 0 ? '—' : envelopeDisplayValue}
				</div>
			{:else}
				<input
					type="text"
					class="h-7 pointer-coarse:h-9 w-14 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 font-mono uppercase disabled:cursor-not-allowed disabled:opacity-50"
					maxlength={4}
					placeholder="0000"
					disabled={playground.isDisabled}
					value={envelopeHexFocused ? envelopeHexInput : envelopeHexValue}
					onfocus={() => {
						envelopeHexFocused = true;
						envelopeHexInput = envelopeHexValue;
					}}
					onblur={() => {
						envelopeHexFocused = false;
						envelopePeriod = parseClampedHex(envelopeHexInput, 4, 0xffff);
						clampEnvelopePeriod();
					}}
					oninput={(e) => {
						const s = sanitizeHexInput(e.currentTarget.value || '', 4);
						envelopeHexInput = s;
						envelopePeriod = parseClampedHex(s, 4, 0xffff);
					}} />
			{/if}
		</label>
		<label class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Shape</span>
			<input
				type="text"
				class="h-7 pointer-coarse:h-9 w-8 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 uppercase disabled:cursor-not-allowed disabled:opacity-50"
				maxlength={1}
				placeholder="0"
				disabled={playground.isDisabled}
				bind:value={envelopeShape}
				onblur={clampEnvelopeShape}
				oninput={(e) => {
					envelopeShape = sanitizeHexInput(e.currentTarget.value || '', 1);
				}} />
		</label>
		<label class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Noise</span>
			<input
				type="text"
				class="h-7 pointer-coarse:h-9 w-10 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 uppercase disabled:cursor-not-allowed disabled:opacity-50"
				maxlength={2}
				placeholder="00"
				disabled={playground.isDisabled}
				bind:value={noiseValue}
				onblur={clampNoiseValue}
				oninput={(e) => {
					noiseValue = sanitizeHexInput(e.currentTarget.value || '', 2);
				}} />
		</label>
		<label class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]"
				>{tableTerm(projectStore.pt3Mode)}</span>
			<input
				type="text"
				class="h-7 pointer-coarse:h-9 w-8 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 uppercase disabled:cursor-not-allowed disabled:opacity-50"
				maxlength={1}
				placeholder="0"
				disabled={playground.isDisabled}
				bind:value={playground.table}
				onblur={playground.clampTable}
				oninput={playground.handleTableInput} />
		</label>
		<label class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Volume</span>
			<input
				type="text"
				class="h-7 pointer-coarse:h-9 w-8 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 uppercase disabled:cursor-not-allowed disabled:opacity-50"
				maxlength={1}
				placeholder="F"
				disabled={playground.isDisabled}
				bind:value={playground.volume}
				onblur={playground.clampVolume}
				oninput={playground.handleVolumeInput} />
		</label>
		<label class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Effect</span>
			<input
				type="text"
				class="h-7 pointer-coarse:h-9 w-14 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 uppercase disabled:cursor-not-allowed disabled:opacity-50"
				maxlength={PIANO_EFFECT_INPUT_LENGTH}
				placeholder="...."
				title="Channel command, as typed in the pattern: for example A037 is arpeggio"
				disabled={playground.isDisabled}
				value={effect}
				oninput={(e) => (effect = clampPianoEffectInput(e.currentTarget.value))} />
		</label>
		<div class="flex flex-col gap-0.5">
			<span class="text-[var(--color-app-text-muted)]">Note</span>
			<div
				bind:this={playground.noteInputEl}
				class="flex h-7 pointer-coarse:h-9 max-w-[10rem] min-w-14 items-center rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1.5 focus:border-[var(--color-app-primary)] focus:outline-none {playground.isDisabled
					? 'pointer-events-none cursor-not-allowed opacity-50'
					: ''}"
				role="textbox"
				tabindex={playground.isDisabled ? -1 : 0}
				aria-label="Note (keyboard: piano keys)"
				aria-disabled={playground.isDisabled}
				title={playground.noteTitle}
				onmousedown={playground.ensureMidiAccess}
				onclick={playground.focusNoteInput}
				onkeydown={playground.handleNoteKeyDown}
				onkeyup={playground.handleNoteKeyUp}
				onblur={playground.handleNoteBlur}>
				{playground.noteDisplay}
			</div>
		</div>
	</div>
</div>
