<script lang="ts">
	import type { createChipPreviewPlayground } from './preview-playground.svelte';

	let { playground }: { playground: ReturnType<typeof createChipPreviewPlayground> } = $props();
</script>

<label class="ml-auto flex items-center gap-1" title="How long the instrument list preview sounds">
	<span>sec</span>
	<input
		type="number"
		min="0.1"
		max="30"
		step="0.1"
		class="h-6 w-14 rounded border border-[var(--color-app-border)] bg-[var(--color-app-surface)] px-1"
		bind:value={playground.duration} />
</label>
<button
	type="button"
	class="h-6 cursor-pointer rounded border border-[var(--color-app-border)] px-2 hover:border-[var(--color-app-primary)]"
	title="Store these preview settings in the current instrument"
	onclick={playground.saveToInstrument}>
	Save to instrument
</button>
