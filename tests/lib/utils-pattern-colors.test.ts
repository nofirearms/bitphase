import { describe, expect, it } from 'vitest';
import { readPatternColors } from '../../src/lib/utils/pattern-colors';

describe('readPatternColors', () => {
	it('keeps colors saved by pattern number', () => {
		expect(readPatternColors({ '7': '#111111' }, { '0': '#222222' }, [3])).toEqual({
			7: '#111111'
		});
	});

	it('moves colors saved by position to the pattern at that position', () => {
		const old = { '0': '#111111', '2': '#222222', '9': '#333333' };
		expect(readPatternColors(undefined, old, [5, 6, 5])).toEqual({ 5: '#111111' });
	});
});
