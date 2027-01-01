<script lang="ts">
	import { noteHistory } from '../../stores/note-history';
	import { spectrumStore } from '../../stores/spectrum';
	import { projectStore } from '../../stores/project.svelte';
	import { instrumentColorsById } from '../../ui-rendering/instrument-pattern-colors';
	import { instrumentDisplayColor } from '../../utils/instrument-display-color';

	let { height = 360 }: { height?: number } = $props();

	/** Samples per outline. Every corner of the forms below falls on one. */
	const POINTS = 120;
	const COPIES = 2;

	/** A regular form: `inner` is the radius halfway between two corners. */
	function regular(corners: number, inner = Math.cos(Math.PI / corners)): number[] {
		const half = Math.PI / corners;
		return Array.from({ length: POINTS }, (_, i) => {
			const turn = ((i / POINTS) * Math.PI * 2) % (2 * half);
			const angle = Math.min(turn, 2 * half - turn);
			return (inner * Math.sin(half)) / (Math.sin(angle) + inner * Math.sin(half - angle));
		});
	}

	const FORMS: number[][] = [
		Array.from({ length: POINTS }, () => 0.9), // circle
		regular(3),
		regular(4),
		regular(5),
		regular(6),
		regular(8),
		regular(4, 0.35), // sparkle
		regular(5, 0.45), // star
		regular(6, 0.55),
		regular(12, 0.75), // sun
		regular(4, 1.25) // puffed square
	];

	const anyForm = (not?: number[]) => {
		const others = FORMS.filter((form) => form !== not);
		return others[Math.floor(Math.random() * others.length)];
	};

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

	function createShape(color: string): Shape {
		const heading = Math.random() * Math.PI * 2;
		return {
			x: 0.15 + Math.random() * 0.7,
			y: 0.15 + Math.random() * 0.7,
			vx: Math.cos(heading) * 0.08,
			vy: Math.sin(heading) * 0.08,
			angle: 0,
			spin: (Math.random() - 0.5) * 0.8,
			radii: [...anyForm()],
			targets: anyForm(),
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

			const note = `${id}:${Math.round(12 * Math.log2(point.pitch || 1))}`;
			const isNewNote = pitches.get(key) !== note;
			pitches.set(key, note);
			for (let copy = 0; copy < COPIES; copy++) {
				let shape = shapes.get(`${id}:${copy}`);
				if (!shape) shapes.set(`${id}:${copy}`, (shape = createShape('')));
				shape.color = instrumentDisplayColor(colors, id);
				// A new note or a sudden rise in loudness turns it into another form.
				if (isNewNote || (level - shape.level > 0.15 && shape.kick < 0.5)) {
					shape.targets = anyForm(shape.targets);
					shape.kick = 1;
					shape.spin = (Math.random() - 0.5) * 2;
				}
			}
		}
		return levels;
	}

	function step(shape: Shape, level: number, seconds: number): void {
		const ease = (rate: number) => 1 - Math.exp(-rate * seconds);
		shape.level += (level - shape.level) * ease(12);
		shape.presence += ((level ? 1 : 0) - shape.presence) * ease(level ? 10 : 1.2);
		shape.kick *= Math.exp(-4 * seconds);
		shape.radii = shape.radii.map((r, i) => r + (shape.targets[i] - r) * ease(6));
		const speed = 0.5 + shape.level * 2 + shape.kick * 3;
		shape.x += shape.vx * speed * seconds;
		shape.y += shape.vy * speed * seconds;
		shape.angle += shape.spin * speed * 0.5 * seconds;
		// Bounce off the edges.
		if (shape.x < 0.12 || shape.x > 0.88) shape.vx = Math.sign(0.5 - shape.x) * Math.abs(shape.vx);
		if (shape.y < 0.12 || shape.y > 0.88) shape.vy = Math.sign(0.5 - shape.y) * Math.abs(shape.vy);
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
		// Grows with the area, so a wide panel is filled too.
		const unit = Math.sqrt(width * height);
		for (const [key, shape] of shapes) {
			const [id, copy] = key.split(/:(?=\d+$)/);
			step(shape, levels.get(id) ?? 0, seconds);
			if (shape.presence < 0.02) continue;
			const size =
				unit * (0.14 + shape.level * 0.18 + shape.kick * 0.08) * (copy === '0' ? 1 : 0.65);
			ctx.save();
			ctx.translate(shape.x * width, shape.y * height);
			ctx.rotate(shape.angle);
			ctx.strokeStyle = ctx.fillStyle = shape.color;
			outline(ctx, shape.radii, size);
			ctx.globalAlpha = shape.presence * (0.08 + shape.level * 0.15);
			ctx.fill();
			ctx.globalAlpha = shape.presence;
			ctx.lineWidth = 6 + shape.kick * 6;
			ctx.stroke();
			// An inner frame.
			outline(ctx, shape.radii, size * 0.65);
			ctx.globalAlpha = shape.presence * 0.55;
			ctx.lineWidth = 3;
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
