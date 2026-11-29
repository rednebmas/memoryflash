import { expect } from 'chai';
import { EMPTY_PENDING, applyPadKey, renderPending } from '../../lib/chordPad';
import { getDefaultChordMemoryChord } from '../../lib/chordTones';
import { chordPadSelector } from '../selectors/chordPadSelector';
import {
	activeChordInputModeSelector,
	chordInputModesSelector,
} from '../selectors/chordInputModeSelector';
import { ChordInputMode, settingsActions } from '../slices/settingsSlice';
import { rhythmCard, setupRhythmStore } from '../testStore';
import { answerChordSymbol } from './answer-chord-symbol-action';

const G_MAJOR = { chordName: 'G', requiredTones: ['G', 'B', 'D'], optionalTones: [] };
const B_MINOR = { chordName: 'Bm', requiredTones: ['B', 'D', 'F#'], optionalTones: [] };

const setup = (mode: ChordInputMode, key?: string) => {
	const card = rhythmCard('a');
	const answer = { ...card.answer, chords: [B_MINOR, G_MAJOR], key };
	const store = setupRhythmStore([{ ...card, answer }]);
	store.dispatch(settingsActions.setChordInputMode(mode));
	return store;
};

const answer = (store: ReturnType<typeof setup>, symbol: string) => {
	let result = false;
	store.dispatch(answerChordSymbol(symbol, (correct) => (result = correct)));
	return result;
};

describe('answerChordSymbol', () => {
	it('grades roman numerals on a chord-name card that has a key', () => {
		const store = setup('numerals', 'G');
		expect(chordPadSelector(store.getState()).rows[0][0]).to.equal('I');
		expect(answer(store, 'Bm')).to.equal(false);
		expect(answer(store, 'iii')).to.equal(true);
		expect(chordPadSelector(store.getState()).committed).to.deep.equal(['iii']);
		expect(answer(store, 'I')).to.equal(true);
	});

	it('grades a slash chord typed as a numeral over its bass degree', () => {
		const store = setup('numerals', 'D');
		expect(answer(store, 'vi')).to.equal(true);
		expect(answer(store, 'IV/V')).to.equal(false);
		expect(answer(store, 'IV/VI')).to.equal(true);
	});

	it('accepts V over the seventh degree for D/F# in G, but not vii° itself', () => {
		const card = rhythmCard('a');
		const chords = [getDefaultChordMemoryChord('D/F#'), getDefaultChordMemoryChord('G')];
		const store = setupRhythmStore([{ ...card, answer: { ...card.answer, chords, key: 'G' } }]);
		store.dispatch(settingsActions.setChordInputMode('numerals'));
		const roots = chordPadSelector(store.getState()).rows[0];
		const typed = (keys: string[]) =>
			renderPending(
				keys.reduce((p, k) => applyPadKey(p, k, roots), EMPTY_PENDING),
				'romanNumerals',
			);
		expect(answer(store, typed(['vii°']))).to.equal(false);
		expect(answer(store, typed(['V', '/', 'I']))).to.equal(false);
		expect(answer(store, typed(['V', '/', 'vii°']))).to.equal(true);
		expect(chordPadSelector(store.getState()).committed).to.deep.equal(['V/VII']);
	});

	it('grades chord names in chord-name mode', () => {
		const store = setup('names', 'G');
		expect(answer(store, 'iii')).to.equal(false);
		expect(answer(store, 'Bm')).to.equal(true);
		expect(chordPadSelector(store.getState()).committed).to.deep.equal(['Bm']);
	});

	it('falls back to chord names when the card has no key', () => {
		const store = setup('numerals');
		expect(chordInputModesSelector(store.getState())).to.deep.equal(['piano', 'names']);
		expect(activeChordInputModeSelector(store.getState())).to.equal('names');
		expect(answer(store, 'Bm')).to.equal(true);
	});
});
