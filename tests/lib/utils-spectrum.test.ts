import { describe, expect, it } from 'vitest';
import { magnitudeSpectrum, SPECTRUM_SIZE } from '../../src/lib/utils/spectrum';

describe('magnitudeSpectrum', () => {
	it('puts a sine into its bin at about its amplitude', () => {
		const bin = 100;
		const samples = Float32Array.from(
			{ length: SPECTRUM_SIZE },
			(_, i) => Math.sin((2 * Math.PI * bin * i) / SPECTRUM_SIZE)
		);
		const magnitudes = magnitudeSpectrum(samples);
		expect(magnitudes[bin]).toBeCloseTo(1, 2);
		expect(magnitudes[bin + 10]).toBeLessThan(0.001);
	});
});
