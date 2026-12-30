/** Samples per analysis. At 48 kHz the bins are about 12 Hz apart, enough to see bass. */
export const SPECTRUM_SIZE = 4096;

/**
 * Magnitudes of a Hann-windowed block, scaled so that a full-scale sine gives about 1.
 * `samples` must hold SPECTRUM_SIZE values.
 */
export function magnitudeSpectrum(samples: Float32Array): Float32Array {
	const size = samples.length;
	const re = new Float32Array(size);
	const im = new Float32Array(size);
	const bits = Math.log2(size);
	for (let i = 0; i < size; i++) {
		let reversed = 0;
		for (let bit = 0; bit < bits; bit++) reversed |= ((i >> bit) & 1) << (bits - 1 - bit);
		re[reversed] = samples[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
	}
	for (let span = 2; span <= size; span *= 2) {
		const angle = (-2 * Math.PI) / span;
		for (let k = 0; k < span / 2; k++) {
			const cos = Math.cos(angle * k);
			const sin = Math.sin(angle * k);
			for (let a = k; a < size; a += span) {
				const b = a + span / 2;
				const tr = re[b] * cos - im[b] * sin;
				const ti = re[b] * sin + im[b] * cos;
				re[b] = re[a] - tr;
				im[b] = im[a] - ti;
				re[a] += tr;
				im[a] += ti;
			}
		}
	}
	const magnitudes = new Float32Array(size / 2);
	for (let i = 0; i < magnitudes.length; i++) {
		magnitudes[i] = Math.hypot(re[i], im[i]) / (size / 4);
	}
	return magnitudes;
}
