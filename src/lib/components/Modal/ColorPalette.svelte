<script lang="ts">
	import { loadColorPalette, saveColorPalette } from '../../utils/color-palette';

	let {
		dragged,
		onPick
	}: {
		/** The color that a drag from the picker puts into a square. */
		dragged: string;
		onPick: (color: string) => void;
	} = $props();

	const DRAG_THRESHOLD = 4;

	let colors = $state(loadColorPalette());
	let target = $state<number | null>(null);
	let start: { x: number; y: number } | null = null;
	let dragging = false;

	export function startDrag(event: PointerEvent): void {
		dragging = false;
		if (event.button !== 0) return;
		start = { x: event.clientX, y: event.clientY };
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function squareAt(event: PointerEvent): number | null {
		const element = document.elementFromPoint(event.clientX, event.clientY);
		const index = element?.closest<HTMLElement>('[data-swatch]')?.dataset.swatch;
		return index === undefined ? null : Number(index);
	}

	export function moveDrag(event: PointerEvent): void {
		if (!start) return;
		if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_THRESHOLD) {
			dragging = true;
		}
		if (!dragging) return;
		target = squareAt(event);
		(event.currentTarget as HTMLElement).style.cursor = 'grabbing';
	}

	export function endDrag(event: PointerEvent): void {
		const index = dragging ? squareAt(event) : null;
		if (index !== null) {
			colors[index] = dragged;
			saveColorPalette(colors);
		}
		(event.currentTarget as HTMLElement).style.cursor = '';
		start = null;
		target = null;
	}

	export function cancelDrag(): void {
		start = null;
		target = null;
		dragging = false;
	}

	/** True once after a drag, so that its click does not open the system picker. */
	export function consumeDrag(): boolean {
		const wasDragging = dragging;
		dragging = false;
		return wasDragging;
	}
</script>

<div class="grid grid-cols-10 gap-1">
	{#each colors as color, index (index)}
		<button
			type="button"
			data-swatch={index}
			title={color}
			aria-label="Use color {color}"
			class={[
				'aspect-square cursor-pointer rounded-sm border border-[var(--color-app-border)]',
				target === index && 'outline-2 outline-[var(--color-app-primary)]'
			]}
			style:background={target === index ? dragged : color}
			onclick={() => onPick(color)}></button>
	{/each}
</div>
