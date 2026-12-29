<script lang="ts">
	import { getContext } from 'svelte';
	import type { Chip } from '../../chips/types';
	import { Instrument } from '../../models/song';
	import type { Table } from '../../models/project';
	import { createDefaultInstrumentMacros } from '../../chips/base/instrument-macros';
	import type { AudioService } from '../../services/audio/audio-service';
	import { playInstrumentPreview } from '../../services/instrument/instrument-preview-player';
	import { editorStateStore } from '../../stores/editor-state.svelte';
	import { projectStore } from '../../stores/project.svelte';
	import { tableIdToDisplayChar } from '../../utils/table-id';

	let { chip }: { chip?: Chip } = $props();

	const services: { audioService: AudioService } = getContext('container');
	const PREVIEW_SECONDS = 0.5;

	function selectTable(table: Table): void {
		editorStateStore.setCurrentTable(table.id);
		if (!chip?.schema.fields?.table) return;

		// A plain tone, so that only the table is heard.
		const tone = new Instrument('01', 'Table preview', chip.type);
		tone.macros = createDefaultInstrumentMacros(chip.instrument.mixerMacroFields);
		tone.preview = {
			notes: [`C-${editorStateStore.octave}`],
			table: tableIdToDisplayChar(table.id),
			volume: 'F',
			left: 'F',
			right: 'F',
			duration: PREVIEW_SECONDS,
			columns: {}
		};
		services.audioService.updateTables(projectStore.tables);
		playInstrumentPreview(services.audioService, tone);
	}
</script>

<div class="h-full overflow-y-auto">
	{#each projectStore.bankTables as table (table.id)}
		{@const selected = table.id === editorStateStore.currentTable}
		<button
			type="button"
			aria-pressed={selected}
			class={[
				'flex w-full cursor-pointer items-center gap-2 border-b border-[var(--color-app-border)] px-2 py-1.5 text-left text-xs',
				selected
					? 'bg-[var(--color-app-primary)] text-[var(--color-app-on-primary)]'
					: 'text-[var(--color-app-text-secondary)] hover:bg-[var(--color-app-surface-hover)]'
			]}
			onclick={() => selectTable(table)}>
			<span class="w-4 shrink-0 font-mono font-semibold">{tableIdToDisplayChar(table.id)}</span>
			<span class="min-w-0 truncate">{table.name}</span>
		</button>
	{:else}
		<p class="px-2 py-6 text-center text-xs text-[var(--color-app-text-tertiary)]">
			No tables yet
		</p>
	{/each}
</div>
