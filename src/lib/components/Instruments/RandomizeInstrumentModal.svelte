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
	import InstrumentColorField from './InstrumentColorField.svelte';
	import {
		instrumentIdLabel,
		instrumentIdToNumber,
		isInstrumentIdInRange,
		isValidInstrumentId,
		normalizeInstrumentId
	} from '../../utils/instrument-id';

	let {
		resolve,
		onCloseRef,
		instrument,
		fields,
		audioService,
		freeId,
		usedIds,
		maxInstruments,
		pt3Mode,
		defaultNameFor
	}: {
		resolve?: (value?: { instrument: Instrument; id: string; name: string }) => void;
		onCloseRef?: { current: (() => void) | null };
		instrument: Instrument;
		fields: readonly InstrumentMacroField[];
		audioService: AudioService;
		/** The suggested number, empty when all of them are taken. */
		freeId: string;
		usedIds: string[];
		maxInstruments: number;
		pt3Mode: boolean;
		/** The name of the new instrument while the field is empty. */
		defaultNameFor: (id: string) => string;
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
	let name = $state('');
	let color = $state<string | undefined>(undefined);
	let number = $state(untrack(() => (freeId ? instrumentIdLabel(freeId, pt3Mode) : '')));

	const id = $derived(normalizeInstrumentId(number));
	const numberError = $derived.by(() => {
		if (usedIds.length >= maxInstruments) return 'No free instrument numbers';
		if (
			!isValidInstrumentId(id) ||
			!isInstrumentIdInRange(id) ||
			instrumentIdToNumber(id) > maxInstruments
		) {
			return pt3Mode ? 'Enter a number from 1 to V' : 'Enter a number from 01 to ZZ';
		}
		return usedIds.includes(id) ? `Number ${number.toUpperCase()} is already used` : null;
	});
	const defaultName = $derived(numberError ? '' : defaultNameFor(id));

	function create(): void {
		if (!candidate || numberError) return;
		resolve?.({
			instrument: { ...candidate, color },
			id,
			name: name.trim() || defaultName
		});
	}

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
	title="Randomize instrument"
	subtitle="The new instrument takes unchecked parameters from instrument {instrument.id}."
	width="w-[32rem]"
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
		<div class="flex items-center gap-4">
			<label class="flex items-center gap-1">
				Number
				<input
					type="text"
					maxlength={pt3Mode ? 1 : 2}
					class="{inputClass} uppercase"
					bind:value={number} />
			</label>
			<InstrumentColorField {color} onColorChange={(next) => (color = next)} />
		</div>
		{#if numberError}
			<p role="alert" class="text-red-400">{numberError}</p>
		{/if}
		<label class="flex items-center gap-2">
			Name
			<input
				type="text"
				placeholder={defaultName}
				class="min-w-0 flex-1 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface-secondary)] px-2 py-1 text-xs"
				bind:value={name}
				onkeydown={(e) => {
					if (e.key === 'Enter') create();
				}} />
		</label>
	</div>

	{#snippet footer()}
		<Button variant="secondary" onclick={() => resolve?.(undefined)}>Cancel</Button>
		<Button variant="secondary" disabled={!anyEnabled} onclick={generate}>Generate</Button>
		<Button variant="secondary" disabled={!candidate} onclick={play}>Play again</Button>
		<Button
			variant="primary"
			disabled={!candidate || !!numberError}
			onclick={create}>
			Create instrument
		</Button>
	{/snippet}
</ModalPanel>
