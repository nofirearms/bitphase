/** Loudness as defined by ITU-R BS.1770, which LUFS meters follow. */

/** K-weighting filter coefficients for a sample rate: a high shelf, then a high pass. */
export function kWeightingFilters(sampleRate: number): { b: number[]; a: number[] }[] {
	const shelf = () => {
		const k = Math.tan((Math.PI * 1681.974450955533) / sampleRate);
		const q = 0.7071752369554196;
		const vh = 10 ** (3.999843853973347 / 20);
		const vb = vh ** 0.4996667741545416;
		const a0 = 1 + k / q + k * k;
		return {
			b: [
				(vh + (vb * k) / q + k * k) / a0,
				(2 * (k * k - vh)) / a0,
				(vh - (vb * k) / q + k * k) / a0
			],
			a: [1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0]
		};
	};
	const highPass = () => {
		const k = Math.tan((Math.PI * 38.13547087602444) / sampleRate);
		const q = 0.5003270373238773;
		const a0 = 1 + k / q + k * k;
		return { b: [1, -2, 1], a: [1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0] };
	};
	return [shelf(), highPass()];
}

/** LUFS of a mean square summed over the channels. */
export function lufs(energy: number): number {
	return energy > 0 ? -0.691 + 10 * Math.log10(energy) : -Infinity;
}

const mean = (values: readonly number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

/** Gated loudness of a whole programme, from the energies of its 400 ms blocks. */
export function integratedLoudness(blocks: readonly number[]): number {
	const audible = blocks.filter((energy) => lufs(energy) > -70);
	if (!audible.length) return -Infinity;
	const gate = lufs(mean(audible)) - 10;
	return lufs(mean(audible.filter((energy) => lufs(energy) > gate)));
}

/**
 * K-weighted mean square of one block of a single channel. The first quarter only
 * settles the filters and is not counted.
 */
export function weightedEnergy(samples: Float32Array, sampleRate: number): number {
	let offset = 0;
	for (const sample of samples) offset += sample;
	offset /= samples.length;
	const signal = Float64Array.from(samples, (sample) => sample - offset);
	for (const { b, a } of kWeightingFilters(sampleRate)) {
		let x1 = 0;
		let x2 = 0;
		let y1 = 0;
		let y2 = 0;
		for (let i = 0; i < signal.length; i++) {
			const x = signal[i];
			const y = b[0] * x + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
			x2 = x1;
			x1 = x;
			y2 = y1;
			y1 = y;
			signal[i] = y;
		}
	}
	const start = signal.length >> 2;
	let sum = 0;
	for (let i = start; i < signal.length; i++) sum += signal[i] * signal[i];
	return sum / (signal.length - start);
}

/** Weighted copies of both channels of `source`, to be read by a meter. */
export function createLoudnessTap(context: AudioContext, source: AudioNode): AnalyserNode[] {
	const splitter = context.createChannelSplitter(2);
	source.connect(splitter);
	return [0, 1].map((channel) => {
		const analyser = context.createAnalyser();
		analyser.fftSize = 32768;
		let node: AudioNode = splitter;
		kWeightingFilters(context.sampleRate).forEach(({ b, a }, index) => {
			const filter = context.createIIRFilter(b, a);
			node.connect(filter, index === 0 ? channel : 0);
			node = filter;
		});
		node.connect(analyser);
		return analyser;
	});
}
