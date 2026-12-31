<script lang="ts">
	import { integratedLoudness, lufs } from '../../services/audio/loudness';
	import { playbackStore } from '../../stores/playback.svelte';

	let {
		analysers,
		sampleRate
	}: {
		analysers: () => AnalyserNode[] | null;
		sampleRate: () => number;
	} = $props();

	const HEIGHT = 80;
	const STEP_MS = 100;
	/** 20 seconds of history. */
	const POINTS = 200;
	const FLOOR = -48;
	const GRID = [-12, -24, -36];

	let canvas = $state<HTMLCanvasElement | null>(null);
	let readout = $state({ momentary: -Infinity, shortTerm: -Infinity, integrated: -Infinity });
	let momentary: number[] = [];
	let shortTerm: number[] = [];
	/** Energies of the last 3 s, and of everything since playback started. */
	let recent: number[] = [];
	let blocks: number[] = [];
	const buffer = new Float32Array(32768);

	$effect(() => {
		if (!playbackStore.isPlaying) return;
		momentary = [];
		shortTerm = [];
		recent = [];
		blocks = [];
	});

	/** Summed mean square of the last 400 ms. */
	function energy(): number {
		const channels = analysers();
		if (!channels) return 0;
		const length = Math.min(buffer.length, Math.round(sampleRate() * 0.4));
		let total = 0;
		for (const analyser of channels) {
			analyser.getFloatTimeDomainData(buffer);
			let sum = 0;
			for (let i = buffer.length - length; i < buffer.length; i++) {
				sum += buffer[i] * buffer[i];
			}
			total += sum / length;
		}
		return total;
	}

	function measure(): void {
		const now = energy();
		// The graph stands still in silence while nothing plays.
		if (!playbackStore.isPlaying && lufs(now) < -70) return;
		recent = [...recent.slice(-29), now];
		if (playbackStore.isPlaying) blocks.push(now);
		const short = lufs(recent.reduce((a, b) => a + b, 0) / recent.length);
		momentary = [...momentary.slice(1 - POINTS), lufs(now)];
		shortTerm = [...shortTerm.slice(1 - POINTS), short];
		readout = {
			momentary: lufs(now),
			shortTerm: short,
			integrated: integratedLoudness(blocks)
		};
		draw();
	}

	const text = (value: number) => (value > -70 ? value.toFixed(1) : '—');

	function draw(): void {
		if (!canvas) return;
		const width = Math.floor(canvas.clientWidth);
		const ctx = canvas.getContext('2d');
		if (!ctx || width === 0) return;
		const scale = window.devicePixelRatio || 1;
		canvas.width = Math.floor(width * scale);
		canvas.height = Math.floor(HEIGHT * scale);
		ctx.setTransform(scale, 0, 0, scale, 0, 0);

		const color = getComputedStyle(canvas).color;
		const y = (value: number) => Math.min(1, Math.max(0, value / FLOOR)) * (HEIGHT - 2) + 1;
		ctx.font = '9px sans-serif';
		ctx.fillStyle = color;
		for (const level of GRID) {
			ctx.globalAlpha = 0.15;
			ctx.fillRect(0, y(level), width, 1);
			ctx.globalAlpha = 0.6;
			ctx.fillText(`${level}`, 2, y(level) - 2);
		}

		const line = (values: number[], stroke: string, alpha: number) => {
			ctx.globalAlpha = alpha;
			ctx.strokeStyle = stroke;
			ctx.beginPath();
			values.forEach((value, index) => {
				const x = width - ((values.length - 1 - index) / (POINTS - 1)) * width;
				if (index === 0) ctx.moveTo(x, y(value));
				else ctx.lineTo(x, y(value));
			});
			ctx.stroke();
		};
		line(momentary, color, 0.6);
		line(shortTerm, '#22c55e', 1);
	}

	$effect(() => {
		const timer = setInterval(measure, STEP_MS);
		return () => clearInterval(timer);
	});
</script>

<div class="relative px-1 text-[var(--color-app-text-muted)]">
	<canvas
		bind:this={canvas}
		class="block w-full"
		style:height="{HEIGHT}px"
		title="Loudness in LUFS before the volume slider. Thin: momentary (400 ms). Green: short term (3 s). I: the whole playback."
	></canvas>
	<div class="pointer-events-none absolute top-0 right-2 flex gap-2 text-[10px] tabular-nums">
		<span>M {text(readout.momentary)}</span>
		<span class="text-green-500">S {text(readout.shortTerm)}</span>
		<span>I {text(readout.integrated)}</span>
		<span>LUFS</span>
	</div>
</div>
