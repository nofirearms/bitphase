<script lang="ts">
	import { spectrumStore } from '../../stores/spectrum';
	import { playbackStore } from '../../stores/playback.svelte';
	import { projectStore } from '../../stores/project.svelte';
	import { instrumentColorsById } from '../../ui-rendering/instrument-pattern-colors';
	import { DEFAULT_COLOR_PALETTE } from '../../utils/color-palette';
	import { instrumentIdToNumber } from '../../utils/instrument-id';
	import { magnitudeSpectrum, SPECTRUM_SIZE } from '../../utils/spectrum';

	let { sampleRate }: { sampleRate: () => number } = $props();

	const HEIGHT = 110;
	const LABEL_HEIGHT = 12;
	const MIN_HZ = 30;
	const MAX_HZ = 16000;
	const MIN_DB = -72;
	const FRAME_MS = 50;
	const STALE_MS = 200;
	const LABELS = [50, 100, 200, 500, 1000, 2000, 5000, 10000];

	let canvas = $state<HTMLCanvasElement | null>(null);
	let legend = $state.raw<{ id: string; color: string }[]>([]);
	/** The loudest level of every column since playback started. */
	let peaks = new Float32Array(0);

	const colors = $derived(instrumentColorsById(projectStore.instruments));

	function colorOf(id: string): string {
		return (
			colors.get(id) ??
			DEFAULT_COLOR_PALETTE[instrumentIdToNumber(id) % DEFAULT_COLOR_PALETTE.length]
		);
	}

	function reset(): void {
		peaks.fill(0);
		legend = [];
	}

	$effect(() => {
		if (!playbackStore.isPlaying) return;
		spectrumStore.clear();
		reset();
	});

	/** 0 at the bottom of the graph, 1 at full scale. */
	function level(magnitude: number): number {
		if (magnitude <= 0) return 0;
		return Math.min(1, Math.max(0, 1 - (20 * Math.log10(magnitude)) / MIN_DB));
	}

	/** The loudest bin under each column; narrow columns at the low end interpolate. */
	function columns(magnitudes: Float32Array, width: number): Float32Array {
		const binHz = sampleRate() / SPECTRUM_SIZE;
		const binAt = (x: number) => (MIN_HZ * (MAX_HZ / MIN_HZ) ** (x / width)) / binHz;
		const out = new Float32Array(width);
		for (let x = 0; x < width; x++) {
			const from = binAt(x);
			const to = binAt(x + 1);
			const low = Math.floor(from);
			let value =
				magnitudes[low] + (magnitudes[low + 1] - magnitudes[low]) * (from - low) || 0;
			for (let bin = Math.ceil(from); bin < to && bin < magnitudes.length; bin++) {
				value = Math.max(value, magnitudes[bin]);
			}
			out[x] = level(value);
		}
		return out;
	}

	function trace(ctx: CanvasRenderingContext2D, values: Float32Array, bottom: number): void {
		ctx.beginPath();
		values.forEach((value, x) => {
			const y = bottom - value * (bottom - 1);
			if (x === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		});
	}

	function draw(): void {
		if (!canvas) return;
		const width = Math.floor(canvas.clientWidth);
		const ctx = canvas.getContext('2d');
		if (!ctx || width === 0) return;
		const scale = window.devicePixelRatio || 1;
		if (canvas.width !== Math.floor(width * scale)) {
			canvas.width = Math.floor(width * scale);
			canvas.height = Math.floor(HEIGHT * scale);
		}
		if (peaks.length !== width) peaks = new Float32Array(width);
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		ctx.clearRect(0, 0, width, HEIGHT);

		const bottom = HEIGHT - LABEL_HEIGHT;
		const textColor = getComputedStyle(canvas).color;
		ctx.font = '9px sans-serif';
		ctx.textAlign = 'center';
		ctx.fillStyle = ctx.strokeStyle = textColor;
		for (const hz of LABELS) {
			const x = (Math.log(hz / MIN_HZ) / Math.log(MAX_HZ / MIN_HZ)) * width;
			ctx.globalAlpha = 0.15;
			ctx.fillRect(x, 0, 1, bottom);
			ctx.globalAlpha = 0.6;
			ctx.fillText(hz < 1000 ? `${hz}` : `${hz / 1000}k`, x, HEIGHT - 2);
		}

		const now = performance.now();
		const heard = new Set(legend.map(({ id }) => id));
		for (const channel of spectrumStore.channels()) {
			if (now - channel.updatedAt > STALE_MS || !channel.instrumentId) continue;
			const values = columns(magnitudeSpectrum(channel.samples), width);
			if (!values.some((value) => value > 0)) continue;
			values.forEach((value, x) => (peaks[x] = Math.max(peaks[x], value)));
			heard.add(channel.instrumentId);

			const color = colorOf(channel.instrumentId);
			trace(ctx, values, bottom);
			ctx.globalAlpha = 1;
			ctx.strokeStyle = color;
			ctx.stroke();
			ctx.lineTo(width - 1, bottom);
			ctx.lineTo(0, bottom);
			ctx.globalAlpha = 0.25;
			ctx.fillStyle = color;
			ctx.fill();
		}

		// What the track has occupied so far.
		trace(ctx, peaks, bottom);
		ctx.globalAlpha = 0.55;
		ctx.strokeStyle = textColor;
		ctx.stroke();
		ctx.globalAlpha = 1;

		if (heard.size !== legend.length) {
			legend = [...heard].sort().map((id) => ({ id, color: colorOf(id) }));
		}
	}

	$effect(() => {
		let frame = 0;
		let last = 0;
		const loop = (time: number) => {
			if (time - last >= FRAME_MS) {
				last = time;
				draw();
			}
			frame = requestAnimationFrame(loop);
		};
		frame = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(frame);
	});
</script>

<div class="relative px-1 text-[var(--color-app-text-muted)]">
	<canvas
		bind:this={canvas}
		class="block w-full cursor-pointer"
		style:height="{HEIGHT}px"
		title="Spectrum. The thin line is the loudest level since playback started; click to reset it."
		onclick={reset}></canvas>
	<div class="pointer-events-none absolute top-0 right-2 flex flex-wrap gap-2 text-[10px]">
		{#each legend as { id, color } (id)}
			<span style:color>{id}</span>
		{/each}
	</div>
</div>
