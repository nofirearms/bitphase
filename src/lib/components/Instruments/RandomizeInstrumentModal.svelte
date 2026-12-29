<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { Instrument } from '../../models/song';
	import type { InstrumentMacroField } from '../../chips/base/instrument-macros';
	import type { AudioService } from '../../services/audio/audio-service';
	import {
		defaultRandomizeSettings,
		randomizeInstrument,
		type RandomizeSettings
	} from '../../services/instrument/randomize-instrument';
	import {
		playInstrumentPreview,
		stopInstrumentPreview
	} from '../../services/instrument/instrument-preview-player';
	import { projectStore } from '../../stores/project.svelte';
	import Button from '../Button/Button.svelte';
	import { ModalPanel } from '../ModalPanel';

	let {
		resolve,
		onCloseRef,
		instrument,
		fields,
		audioService
	}: {
		resolve?: (value?: Instrument) => void;
		onCloseRef?: { current: (() => void) | null };
		instrument: Instrument;
		fields: readonly InstrumentMacroField[];
		audioService: AudioService;
	} = $props();

	const storageKey = untrack(() => `bitphase-randomize-${instrument.chipType ?? 'ay'}`);

	function loadSettings(): RandomizeSettings {
		const defaults = defaultRandomizeSettings(untrack(() => fields));
		try {
			const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
			if (saved) {
				return { ...defaults, ...saved, fields: { ...defaults.fields, ...saved.fields } };
			}
		} catch {
			// Nothing usable was stored.
		}
		return defaults;
	}

	let settings = $state<RandomizeSettings>(loadSettings());
	let candidate = $state.raw<Instrument | null>(null);

	function generate(): void {
		try {
			localStorage.setItem(storageKey, JSON.stringify(settings));
		} catch {
			// The settings just are not remembered.
		}
		candidate = randomizeInstrument(instrument, fields, $state.snapshot(settings));
		play();
	}

	function play(): void {
		if (candidate) playInstrumentPreview(audioService, candidate);
	}

	const anyEnabled = $derived(fields.some((field) => settings.fields[field.id]?.enabled));

	$effect(() => {
		if (!onCloseRef) return;
		onCloseRef.current = () => resolve?.(undefined);
		return () => {
			onCloseRef.current = null;
		};
	});

	onDestroy(() => {
		stopInstrumentPreview();
		// The preview replaces the instruments held by the audio engine.
		audioService.updateInstruments(projectStore.instruments);
	});

	const inputClass =
		'w-16 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface-secondary)] px-1 py-0.5 text-xs';
</script>

<ModalPanel
	title="Randomize instrument {instrument.id}"
	subtitle="Unchecked parameters keep their current values."
	width="w-[28rem]"
	compact>
	<div class="flex flex-col gap-2 text-xs text-[var(--color-app-text-primary)]">
		<div class="flex items-center gap-4">
			<label class="flex items-center gap-1">
				Steps (ticks)
				<input type="number" min="1" max="64" class={inputClass} bind:value={settings.steps} />
			</label>
			<label class="flex items-center gap-1">
				Loop from
				<input type="number" min="0" max="63" class={inputClass} bind:value={settings.loop} />
			</label>
		</div>
		<div class="max-h-[50vh] overflow-y-auto">
			{#each fields as field (field.id)}
				{@const setting = settings.fields[field.id]}
				{#if setting}
					<div class="flex min-h-7 items-center gap-2 border-b border-[var(--color-app-border)]">
						<label class="flex flex-1 cursor-pointer items-center gap-2">
							<input type="checkbox" bind:checked={setting.enabled} />
							{field.title.split(/[.:]/)[0]}
						</label>
						{#if field.kind === 'boolean'}
							<input type="number" min="0" max="100" class={inputClass} bind:value={setting.chance} />
							<span class="w-[4.5rem]">% on</span>
						{:else if field.kind !== 'enum'}
							<input
								type="number"
								min={field.min}
								max={field.max}
								aria-label="{field.title} from"
								class={inputClass}
								bind:value={setting.min} />
							<span>…</span>
							<input
								type="number"
								min={field.min}
								max={field.max}
								aria-label="{field.title} to"
								class={inputClass}
								bind:value={setting.max} />
						{/if}
					</div>
				{/if}
			{/each}
		</div>
	</div>

	{#snippet footer()}
		<Button variant="secondary" onclick={() => resolve?.(undefined)}>Cancel</Button>
		<Button variant="secondary" disabled={!anyEnabled} onclick={generate}>Generate</Button>
		<Button variant="secondary" disabled={!candidate} onclick={play}>Play again</Button>
		<Button
			variant="primary"
			disabled={!candidate}
			onclick={() => resolve?.(candidate ?? undefined)}>
			Apply
		</Button>
	{/snippet}
</ModalPanel>
