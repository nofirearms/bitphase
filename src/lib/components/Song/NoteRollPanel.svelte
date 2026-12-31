<script lang="ts">
	import { noteHistory, type NotePoint } from '../../stores/note-history';
	import { playbackStore } from '../../stores/playback.svelte';
	import { projectStore } from '../../stores/project.svelte';
	import { instrumentColorsById } from '../../ui-rendering/instrument-pattern-colors';
	import { instrumentDisplayColor } from '../../utils/instrument-display-color';

	let { height = 100 }: { height?: number } = $props();

	const NOISE_LANE = 6;
	const WINDOW_MS = 6000;
	/** A longer pause between two points is a gap, not a held note. */
	const MAX_HOLD_MS = 60;
	const MIN_SEMITONES = 24;
	const C0_HZ = 16.3516;

	let canvas = $state<HTMLCanvasElement | null>(null);
	/** The pitch range in semitones above C0. It only grows while a song plays. */
	let lowest = Infinity;
	let highest = -Infinity;

	const colors = $derived(instrumentColorsById(projectStore.instruments));

	$effect(() => {
		if (!playbackStore.isPlaying) return;
		noteHistory.clear();
		lowest = Infinity;
		highest = -Infinity;
	});

	const semitone = (hz: number) => 12 * Math.log2(hz / C0_HZ);

	function widenRange(): void {
		for (const points of noteHistory.channels()) {
			for (const { pitch } of points) {
				if (!pitch) continue;
				const note = semitone(pitch);
				lowest = Math.min(lowest, note);
				highest = Math.max(highest, note);
			}
		}
	}

	function drawChannel(
		ctx: CanvasRenderingContext2D,
		points: readonly NotePoint[],
		x: (time: number) => number,
		y: (pitch: number) => number,
		now: number
	): void {
		points.forEach((point, index) => {
			if (point.pitch === null || !point.instrumentId) return;
			const until = Math.min(points[index + 1]?.time ?? now, point.time + MAX_HOLD_MS);
			const left = x(point.time);
			const width = Math.max(1, x(until) - left + 0.5);
			if (left + width < 0) return;
			ctx.fillStyle = instrumentDisplayColor(colors, point.instrumentId);
			if (point.pitch === 0) ctx.fillRect(left, height - NOISE_LANE + 1, width, 3);
			else ctx.fillRect(left, y(point.pitch) - 1.5, width, 3);
		});
	}

	function draw(): void {
		if (!canvas) return;
		const width = Math.floor(canvas.clientWidth);
		const ctx = canvas.getContext('2d');
		if (!ctx || width === 0) return;
		const scale = window.devicePixelRatio || 1;
		if (
			canvas.width !== Math.floor(width * scale) ||
			canvas.height !== Math.floor(height * scale)
		) {
			canvas.width = Math.floor(width * scale);
			canvas.height = Math.floor(height * scale);
		}
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		ctx.clearRect(0, 0, width, height);

		// The picture stands still once nothing new arrives.
		const time = performance.now();
		const now = time - noteHistory.latest < 100 ? time : noteHistory.latest;
		widenRange();
		if (lowest > highest) return;

		const spare = Math.max(0, MIN_SEMITONES - (highest - lowest)) / 2;
		const bottom = lowest - spare - 1;
		const top = highest + spare + 1;
		const area = height - NOISE_LANE;
		const yOfNote = (note: number) => area - ((note - bottom) / (top - bottom)) * area;
		const x = (at: number) => width - ((now - at) / WINDOW_MS) * width;

		ctx.font = '9px sans-serif';
		ctx.fillStyle = getComputedStyle(canvas).color;
		for (let note = Math.ceil(bottom / 12) * 12; note <= top; note += 12) {
			const line = yOfNote(note);
			ctx.globalAlpha = 0.15;
			ctx.fillRect(0, line, width, 1);
			ctx.globalAlpha = 0.6;
			ctx.fillText(`C${note / 12}`, 2, line - 2);
		}
		ctx.globalAlpha = 1;

		for (const points of noteHistory.channels()) {
			drawChannel(ctx, points, x, (pitch) => yOfNote(semitone(pitch)), now);
		}
	}

	$effect(() => {
		let frame = requestAnimationFrame(function loop() {
			draw();
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<div class="px-1 text-[var(--color-app-text-muted)]">
	<canvas
		bind:this={canvas}
		class="block w-full"
		style:height="{height}px"
		title="Notes of every channel, newest on the right. Noise without a tone is along the bottom."
	></canvas>
</div>
