<script lang="ts">
	import { noteHistory } from '../../stores/note-history';
	import { spectrumStore } from '../../stores/spectrum';
	import { projectStore } from '../../stores/project.svelte';
	import { instrumentColorsById } from '../../ui-rendering/instrument-pattern-colors';
	import { instrumentDisplayColor } from '../../utils/instrument-display-color';

	let { height = 360 }: { height?: number } = $props();

	const POINTS = 16;

	/** One flying outline per instrument. Positions are fractions of the canvas. */
	type Shape = {
		x: number;
		y: number;
		vx: number;
		vy: number;
		angle: number;
		spin: number;
		radii: number[];
		targets: number[];
		level: number;
		kick: number;
		presence: number;
		color: string;
	};

	let canvas = $state<HTMLCanvasElement | null>(null);
	const shapes = new Map<string, Shape>();
	const pitches = new Map<string, string>();

	const colors = $derived(instrumentColorsById(projectStore.instruments));

	function randomOutline(spikiness: number): number[] {
		// A few outlines to morph between: blob, star, polygon.
		const style = Math.floor(Math.random() * 3);
		const corners = 3 + Math.floor(Math.random() * 4);
		return Array.from({ length: POINTS }, (_, i) => {
			if (style === 0) return 1 + (Math.random() - 0.5) * (0.5 + spikiness);
			if (style === 1) return i % 2 ? 0.75 - spikiness * 0.4 : 1.1 + Math.random() * 0.4;
			return 0.8 + 0.5 * Math.abs(Math.cos((i / POINTS) * Math.PI * corners));
		});
	}

	function createShape(color: string): Shape {
		const heading = Math.random() * Math.PI * 2;
		return {
			x: 0.15 + Math.random() * 0.7,
			y: 0.15 + Math.random() * 0.7,
			vx: Math.cos(heading) * 0.08,
			vy: Math.sin(heading) * 0.08,
			angle: 0,
			spin: (Math.random() - 0.5) * 0.8,
			radii: randomOutline(0),
			targets: randomOutline(0),
			level: 0,
			kick: 0,
			presence: 0,
			color
		};
	}

	/** Takes the loudness and new notes of what plays now. */
	function listen(now: number): Map<string, number> {
		const levels = new Map<string, number>();
		if (now - noteHistory.latest > 100) return levels;
		const sound = new Map(spectrumStore.entries());
		for (const [key, points] of noteHistory.entries()) {
			const point = points[points.length - 1];
			if (!point || point.pitch === null || !point.instrumentId) {
				pitches.delete(key);
				continue;
			}
			const id = point.instrumentId;
			const samples = sound.get(key)?.samples.subarray(-1024);
			let sum = 0;
			let squares = 0;
			for (const sample of samples ?? []) {
				sum += sample;
				squares += sample * sample;
			}
			const count = samples?.length || 1;
			const rms = Math.sqrt(Math.max(0, squares / count - (sum / count) ** 2));
			const level = Math.min(1, rms * 5);
			if (level < 0.01) continue;
			levels.set(id, Math.max(levels.get(id) ?? 0, level));

			let shape = shapes.get(id);
			if (!shape) shapes.set(id, (shape = createShape('')));
			shape.color = instrumentDisplayColor(colors, id);
			const note = `${id}:${Math.round(12 * Math.log2(point.pitch || 1))}`;
			if (pitches.get(key) !== note) {
				pitches.set(key, note);
				const height = point.pitch ? Math.min(1, Math.log2(point.pitch / 55 + 1) / 6) : 1;
				shape.targets = randomOutline(height);
				shape.kick = 1;
				shape.spin = (Math.random() - 0.5) * (1 + height * 3);
			}
		}
		return levels;
	}

	function step(shape: Shape, level: number, seconds: number): void {
		const ease = (rate: number) => 1 - Math.exp(-rate * seconds);
		shape.level += (level - shape.level) * ease(12);
		shape.presence += ((level ? 1 : 0) - shape.presence) * ease(level ? 10 : 1.2);
		shape.kick *= Math.exp(-4 * seconds);
		shape.radii = shape.radii.map((r, i) => r + (shape.targets[i] - r) * ease(5));
		const speed = 0.5 + shape.level * 2 + shape.kick * 3;
		shape.x += shape.vx * speed * seconds;
		shape.y += shape.vy * speed * seconds;
		shape.angle += shape.spin * speed * 0.5 * seconds;
		// Bounce off the edges.
		if (shape.x < 0.05 || shape.x > 0.95) shape.vx = Math.sign(0.5 - shape.x) * Math.abs(shape.vx);
		if (shape.y < 0.05 || shape.y > 0.95) shape.vy = Math.sign(0.5 - shape.y) * Math.abs(shape.vy);
	}

	function outline(ctx: CanvasRenderingContext2D, radii: number[], size: number): void {
		const points = radii.map((radius, i) => {
			const angle = (i / radii.length) * Math.PI * 2;
			return [Math.cos(angle) * radius * size, Math.sin(angle) * radius * size];
		});
		ctx.beginPath();
		for (const [x, y] of points) ctx.lineTo(x, y);
		ctx.closePath();
	}

	function draw(now: number, seconds: number): void {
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
		ctx.lineJoin = 'round';

		const levels = listen(now);
		const unit = Math.min(width, height);
		for (const [id, shape] of shapes) {
			step(shape, levels.get(id) ?? 0, seconds);
			if (shape.presence < 0.02) continue;
			const size = unit * (0.07 + shape.level * 0.16 + shape.kick * 0.09);
			ctx.save();
			ctx.translate(shape.x * width, shape.y * height);
			ctx.rotate(shape.angle);
			outline(ctx, shape.radii, size);
			ctx.strokeStyle = shape.color;
			ctx.lineWidth = 3 + shape.kick * 3;
			ctx.globalAlpha = shape.presence;
			ctx.stroke();
			ctx.restore();
		}
	}

	$effect(() => {
		let previous = performance.now();
		let frame = requestAnimationFrame(function loop(now) {
			draw(now, Math.min(0.05, Math.max(0, (now - previous) / 1000)));
			previous = now;
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<canvas bind:this={canvas} class="block w-full" style:height="{height}px"></canvas>
