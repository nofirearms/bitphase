<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		id,
		initial,
		children
	}: { id: string; initial: number; children: Snippet<[number]> } = $props();

	const MIN = 50;
	const MAX = 600;
	const key = () => `bitphase-visual-height-${id}`;
	const clamp = (value: number) => Math.round(Math.min(MAX, Math.max(MIN, value)));

	function load(): number {
		try {
			const saved = Number(localStorage.getItem(key()));
			return saved ? clamp(saved) : initial;
		} catch {
			return initial;
		}
	}

	let height = $state(load());
	let drag: { y: number; height: number } | null = null;

	function save(): void {
		drag = null;
		try {
			localStorage.setItem(key(), String(height));
		} catch {
			// The height is only a convenience.
		}
	}
</script>

<div class="shrink-0">
	{@render children(height)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="h-1.5 cursor-row-resize touch-none border-b border-[var(--color-app-border)]/50 hover:bg-[var(--color-app-primary)]"
		title="Drag to resize, double-click to reset"
		onpointerdown={(event) => {
			event.preventDefault();
			event.currentTarget.setPointerCapture(event.pointerId);
			drag = { y: event.clientY, height };
		}}
		onpointermove={(event) => {
			if (drag) height = clamp(drag.height + event.clientY - drag.y);
		}}
		onpointerup={save}
		onpointercancel={save}
		ondblclick={() => {
			height = initial;
			save();
		}}></div>
</div>
