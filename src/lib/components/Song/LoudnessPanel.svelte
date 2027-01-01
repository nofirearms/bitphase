<script lang="ts">
	import { untrack } from 'svelte';
	import { integratedLoudness, lufs, weightedEnergy } from '../../services/audio/loudness';
	import { playbackStore } from '../../stores/playback.svelte';
	import { spectrumStore } from '../../stores/spectrum';
	import { projectStore } from '../../stores/project.svelte';

	let {
		analysers,
		sampleRate,
		height = 80
	}: {
		analysers: () => AnalyserNode[] | null;
		sampleRate: () => number;
		height?: number;
	} = $props();

	const COLORS = ['#f38ba8', '#89b4fa', '#f9e2af', '#cba6f7', '#94e2d5', '#fab387'];
	const STALE_MS = 200;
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

	type ChannelMeter = { key: string; label: string; color: string; value: number };
	let meters = $state.raw<ChannelMeter[]>([]);
	let hidden = $state<Record<string, boolean>>({});
	/** Per channel: the energies and the short term loudness history. */
	const tracks = new Map<string, { recent: number[]; history: number[] }>();

	$effect(() => {
		if (!playbackStore.isPlaying) return;
		momentary = [];
		shortTerm = [];
		recent = [];
		blocks = [];
		tracks.clear();
		meters = untrack(() => meters).map((meter) => ({ ...meter, value: -Infinity }));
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

	function measureChannels(): void {
		const playing = new Map(spectrumStore.entries());
		// Channels that have not reported again yet keep their place.
		const keys = [...new Set([...meters.map((meter) => meter.key), ...playing.keys()])]
			.filter((key) => Number(key.split(':')[0]) < projectStore.songs.length)
			.sort();
		const severalChips = keys.some((key) => !key.startsWith('0:'));
		const time = performance.now();
		meters = keys.map((key, index) => {
			const channel = playing.get(key);
			const track = tracks.get(key) ?? { recent: [], history: [] };
			tracks.set(key, track);
			const sound =
				!channel || time - channel.updatedAt > STALE_MS
					? 0
					: weightedEnergy(channel.samples, sampleRate());
			track.recent = [...track.recent.slice(-29), sound];
			const value = lufs(track.recent.reduce((a, b) => a + b, 0) / track.recent.length);
			track.history = [...track.history.slice(1 - POINTS), value];
			const [chip, number] = key.split(':').map(Number);
			return {
				key,
				label: `${severalChips ? chip + 1 : ''}${String.fromCharCode(65 + number)}`,
				color: COLORS[index % COLORS.length],
				value
			};
		});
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
		measureChannels();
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
		canvas.height = Math.floor(height * scale);
		ctx.setTransform(scale, 0, 0, scale, 0, 0);

		const color = getComputedStyle(canvas).color;
		const y = (value: number) => Math.min(1, Math.max(0, value / FLOOR)) * (height - 2) + 1;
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
		for (const meter of meters) {
			if (!hidden[meter.key]) line(tracks.get(meter.key)?.history ?? [], meter.color, 0.8);
		}
		line(momentary, color, 0.6);
		line(shortTerm, '#22c55e', 1);
	}

	// Redraws after a resize, or when the tab is shown again while nothing plays.
	$effect(() => {
		if (!canvas) return;
		const observer = new ResizeObserver(() => draw());
		observer.observe(canvas);
		return () => observer.disconnect();
	});

	$effect(() => {
		const timer = setInterval(measure, STEP_MS);
		return () => clearInterval(timer);
	});
</script>

<div class="px-1 text-[var(--color-app-text-muted)]">
	<div class="flex flex-wrap justify-end gap-x-3 px-1 py-0.5 text-xs tabular-nums">
		<span>M {text(readout.momentary)}</span>
		<span class="text-green-500">S {text(readout.shortTerm)}</span>
		<span>I {text(readout.integrated)}</span>
		<span>LUFS</span>
	</div>
	{#if meters.length}
		<div class="flex flex-wrap justify-end gap-x-3 px-1 pb-0.5 text-xs tabular-nums">
			{#each meters as meter (meter.key)}
				<button
					type="button"
					class="min-w-16 cursor-pointer text-right {hidden[meter.key] ? 'opacity-40' : ''}"
					style:color={meter.color}
					title="Short term loudness of the channel, before panning. Click to show or hide its line."
					onclick={() => (hidden[meter.key] = !hidden[meter.key])}>
					{meter.label} {text(meter.value)}
				</button>
			{/each}
		</div>
	{/if}
	<canvas
		bind:this={canvas}
		class="block w-full"
		style:height="{height}px"
		title="Loudness in LUFS before the volume slider. White: momentary (400 ms). Green: short term (3 s). Other colors: channels. I: the whole playback."
	></canvas>
</div>
