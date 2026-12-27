import type { Pattern } from '../../models/song';
import { parseClampedHex } from '../base/preview-row-utils';

export function applyAyPreviewColumns(
	pattern: Pattern,
	columns: { envelope?: string; noise?: string; shape?: string }
): void {
	const row = pattern.patternRows[0];
	row.envelopeValue = parseClampedHex(columns.envelope ?? '', 4, 0xffff);
	row.noiseValue = parseClampedHex(columns.noise ?? '', 2, 0x1f);
	row.envelopeEffect = null;
	const shape = columns.shape ? parseClampedHex(columns.shape, 1, 15) : 0;
	for (const channel of pattern.channels) {
		channel.rows[0].envelopeShape = shape;
	}
}
