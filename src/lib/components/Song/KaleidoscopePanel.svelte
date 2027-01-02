<script lang="ts">
	import { noteHistory } from '../../stores/note-history';
	import { projectStore } from '../../stores/project.svelte';
	import { instrumentColorsById } from '../../ui-rendering/instrument-pattern-colors';
	import { instrumentDisplayColor } from '../../utils/instrument-display-color';

	let { height = 320 }: { height?: number } = $props();

	/** Mirrored sectors of the circle. */
	const SECTORS = 12;
	const MAX_SHAPES = 220;
	/** A held note keeps throwing shapes at this pace. */
	const REPEAT_MS = 110;

	type Shape = {
		born: number;
		life: number;
		angle: number;
		start: number;
		speed: number;
		size: number;
		spin: number;
		kind: number;
		color: string;
	};

	let canvas = $state<HTMLCanvasElement | null>(null);
	let shapes: Shape[] = [];
	const last = new Map<number, { pitch: number; id: string; at: number }>();

	const colors = $derived(instrumentColorsById(projectStore.instruments));

	const hash = (text: string) => [...text].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7);

	function spawn(now: number): void {
		// Old history is left alone once nothing new arrives.
		if (now - noteHistory.latest > 100) return;
		let channel = 0;
		for (const points of noteHistory.channels()) {
			const index = channel++;
			const point = points[points.length - 1];
			if (!point || point.pitch === null || !point.instrumentId) {
				last.delete(index);
				continue;
			}
			const { pitch, instrumentId: id } = point;
			const previous = last.get(index);
			const onset =
				!previous || previous.id !== id || Math.abs(previous.pitch - pitch) > pitch * 0.04;
			if (!onset && now - previous.at < REPEAT_MS) continue;
			last.set(index, { pitch, id, at: now });

			// 0 for low notes, 1 for high ones; noise counts as the highest.
			const tone = pitch ? Math.min(1, Math.max(0, Math.log2(pitch / 55) / 6)) : 1;
			const seed = Math.abs(hash(id));
			for (let i = 0; i < (onset ? 3 : 1); i++) {
				shapes.push({
					born: now,
					life: 1400 + Math.random() * 1200,
					angle: tone * (Math.PI / SECTORS) + Math.random() * 0.35 + index * 0.2,
					start: 0.04 + tone * 0.2 + Math.random() * 0.15,
					speed: 0.25 + Math.random() * (onset ? 0.75 : 0.5),
					size: pitch ? (onset ? 0.13 : 0.08) * (1.2 - tone * 0.7) : 0.025,
					spin: (Math.random() - 0.5) * 6,
					kind: pitch ? seed % 4 : 4,
					color: instrumentDisplayColor(colors, id)
				});
			}
		}
		shapes = shapes.slice(-MAX_SHAPES);
	}

	/** Circle, square, triangle, star, or a spark for noise. */
	function outline(ctx: CanvasRenderingContext2D, kind: number, size: number): void {
		ctx.beginPath();
		if (kind === 0) ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
		else if (kind === 1) ctx.rect(-size / 2, -size / 2, size, size);
		else if (kind === 4) {
			ctx.moveTo(-size, 0);
			ctx.lineTo(size, 0);
		} else {
			const corners = kind === 2 ? 3 : 10;
			for (let i = 0; i < corners; i++) {
				const radius = kind === 3 && i % 2 ? size * 0.28 : size * 0.65;
				const angle = (i / corners) * Math.PI * 2;
				ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
			}
			ctx.closePath();
		}
	}

	function draw(now: number): void {
		if (!canvas) return;
		const width = Math.floor(canvas.clientWidth);
		const ctx = canvas.getContext('2d');
		if (!ctx || width === 0) return;
		spawn(now);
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
		ctx.translate(width / 2, height / 2);
		ctx.rotate(now / 9000);

		const reach = Math.hypot(width, height) / 2;
		shapes = shapes.filter((shape) => now - shape.born < shape.life);
		for (const shape of shapes) {
			const age = (now - shape.born) / shape.life;
			const radius = (shape.start + shape.speed * age) * reach;
			const size = shape.size * reach * 0.8 * (1 + age);
			ctx.strokeStyle = ctx.fillStyle = shape.color;
			ctx.lineWidth = 1.5;
			for (let sector = 0; sector < SECTORS; sector++) {
				for (const mirror of [1, -1]) {
					ctx.save();
					ctx.rotate((sector / SECTORS) * Math.PI * 2);
					ctx.scale(1, mirror);
					ctx.rotate(shape.angle + age * 0.4);
					ctx.translate(radius, 0);
					ctx.rotate(shape.spin * age);
					outline(ctx, shape.kind, size);
					ctx.globalAlpha = (1 - age) * 0.2;
					ctx.fill();
					ctx.globalAlpha = Math.min(1, (1 - age) * 1.5);
					ctx.stroke();
					ctx.restore();
				}
			}
		}
	}

	$effect(() => {
		let frame = requestAnimationFrame(function loop(now) {
			draw(now);
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<canvas bind:this={canvas} class="block w-full" style:height="{height}px"></canvas>
