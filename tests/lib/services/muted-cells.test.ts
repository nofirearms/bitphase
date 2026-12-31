import { describe, expect, it } from 'vitest';
import { AYConverter } from '../../../src/lib/chips/ay/adapter';
import { AY_CHIP_SCHEMA } from '../../../src/lib/chips/ay/schema';
import { Note, NoteName, Pattern } from '../../../src/lib/models/song';
import { keepMutedCells, toggleMutedCells } from '../../../src/lib/services/pattern/muted-cells';
import { PatternService } from '../../../src/lib/services/pattern/pattern-service';

const converter = keepMutedCells(new AYConverter());
const cells = ['note', 'instrument'].map((fieldKey) => ({ row: 1, channelIndex: 0, fieldKey }));

function patternWithNote(): Pattern {
	const pattern = new Pattern(0, 4, AY_CHIP_SCHEMA);
	pattern.channels[0].rows[1].note = new Note(NoteName.C, 4);
	pattern.channels[0].rows[1].instrument = 2;
	return pattern;
}

function toggle(pattern: Pattern): Pattern {
	const generic = converter.toGeneric(pattern);
	toggleMutedCells(generic, cells);
	return converter.fromGeneric(generic);
}

describe('muted cells', () => {
	it('empties the cells, keeps the values aside and brings them back', () => {
		const muted = toggle(patternWithNote());
		const row = muted.channels[0].rows[1];
		expect(row.note.name).toBe(NoteName.None);
		expect(row.instrument).toBe(0);
		expect(row.muted).toEqual({ note: 'C-4', instrument: 2 });

		const back = toggle(muted).channels[0].rows[1];
		expect(back.note.name).toBe(NoteName.C);
		expect(back.instrument).toBe(2);
		expect(back.muted).toBeUndefined();
	});

	it('survives other edits, and gives way to a value typed over it', () => {
		const generic = converter.toGeneric(toggle(patternWithNote()));
		generic.channels[0].rows[1].instrument = 3;
		expect(converter.fromGeneric(generic).channels[0].rows[1].muted).toEqual({ note: 'C-4' });
	});

	it('moves with its row in one channel only', () => {
		const muted = toggle(patternWithNote());
		muted.channels[1].rows[1].instrument = 5;
		const shifted = PatternService.shiftColumnRows(muted, converter, 0, 0, 'insert')!;
		expect(shifted.channels[0].rows[2].muted).toEqual({ note: 'C-4', instrument: 2 });
		expect(shifted.channels[0].rows[1].muted).toBeUndefined();
		expect(shifted.channels[1].rows[1].instrument).toBe(5);

		const removed = PatternService.shiftColumnRows(shifted, converter, 0, 0, 'remove')!;
		expect(removed.channels[0].rows[1].muted).toEqual({ note: 'C-4', instrument: 2 });
	});

	it('is still there after saving and opening', () => {
		const saved = JSON.parse(JSON.stringify(toggle(patternWithNote())));
		expect(saved.channels[0].rows[1].muted).toEqual({ note: 'C-4', instrument: 2 });
	});
});
