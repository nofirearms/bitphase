import { SPECTRUM_SIZE } from '../utils/spectrum';

export interface SpectrumChannel {
	samples: Float32Array;
	instrumentId: string | null;
	updatedAt: number;
}

/**
 * The latest sound of every channel, for the spectrum panel. Not reactive on purpose:
 * the panel reads it at its own pace.
 */
const channels = new Map<string, SpectrumChannel>();

export const spectrumStore = {
	push(chipIndex: number, blocks: Float32Array[], instrumentIds: (string | null)[]): void {
		blocks.forEach((block, index) => {
			const key = `${chipIndex}:${index}`;
			let channel = channels.get(key);
			if (!channel) {
				channel = {
					samples: new Float32Array(SPECTRUM_SIZE),
					instrumentId: null,
					updatedAt: 0
				};
				channels.set(key, channel);
			}
			channel.samples.copyWithin(0, block.length);
			channel.samples.set(block, SPECTRUM_SIZE - block.length);
			channel.instrumentId = instrumentIds[index] ?? null;
			channel.updatedAt = performance.now();
		});
	},
	/** Keys are `chip:channel`. */
	entries(): [string, SpectrumChannel][] {
		return [...channels];
	},
	channels(): Iterable<SpectrumChannel> {
		return channels.values();
	},
	clear(): void {
		channels.clear();
	}
};
