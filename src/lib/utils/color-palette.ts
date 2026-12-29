import { parseHexColor } from './hex-color';

export const DEFAULT_COLOR_PALETTE: readonly string[] = [
	'#e53935', '#fb8c00', '#fdd835', '#7cb342', '#00897b',
	'#00acc1', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60',
	'#ef9a9a', '#ffcc80', '#fff59d', '#c5e1a5', '#80cbc4',
	'#90caf9', '#b39ddb', '#8d6e63', '#9e9e9e', '#455a64'
];

const STORAGE_KEY = 'bitphase-color-palette';

/** The saved palette, with defaults in place of anything missing or unreadable. */
export function loadColorPalette(): string[] {
	let saved: unknown = null;
	try {
		saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
	} catch {
		// Nothing usable was stored.
	}
	return DEFAULT_COLOR_PALETTE.map((fallback, index) => {
		const value = Array.isArray(saved) ? saved[index] : null;
		return (typeof value === 'string' && parseHexColor(value)) || fallback;
	});
}

export function saveColorPalette(colors: readonly string[]): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
	} catch {
		// The palette just is not remembered.
	}
}
