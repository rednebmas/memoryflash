import { createSelector } from '@reduxjs/toolkit';
import { ReduxState } from '../store';
import { studiedChordMemoryAnswerSelector } from './chordInputModeSelector';
import { displayChordSymbol } from '../../lib/romanNumerals';
import { padRows } from '../../lib/chordPad';

export const chordPadSelector = createSelector(
	[studiedChordMemoryAnswerSelector, (state: ReduxState) => state.scheduler.multiPartCardIndex],
	(answer, index) => {
		const notation = answer?.notation ?? 'chordNames';
		const chords = answer?.chords ?? [];
		return {
			notation,
			key: answer?.key,
			total: chords.length,
			committed: answer
				? chords.slice(0, index).map((c) => displayChordSymbol(c, answer))
				: [],
			rows: padRows(notation, answer?.key),
		};
	},
);
