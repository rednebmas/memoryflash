import { createSelector } from '@reduxjs/toolkit';
import { ReduxState } from '../store';
import { ChordInputMode } from '../slices/settingsSlice';
import { AnswerType, ChordMemoryAnswer, ChordNotation } from '../../types/Cards';
import { sessionCardsSelector } from './scheduledCardsSelector';

const isNarrowScreen = (): boolean =>
	typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

export const chordInputModeSelector = createSelector(
	[(state: ReduxState) => state.settings.chordInputMode],
	(mode): ChordInputMode => mode ?? (isNarrowScreen() ? 'names' : 'piano'),
);

export const usesChordPadSelector = createSelector(
	[chordInputModeSelector],
	(mode) => mode !== 'piano',
);

export const currentChordMemoryAnswerSelector = createSelector(
	[sessionCardsSelector],
	({ cards, index }) => {
		const answer = cards[index]?.answer;
		return answer?.type === AnswerType.ChordMemory ? (answer as ChordMemoryAnswer) : null;
	},
);

export const chordInputModesSelector = createSelector(
	[currentChordMemoryAnswerSelector],
	(answer): ChordInputMode[] => {
		if (!answer) return [];
		return answer.key ? ['piano', 'names', 'numerals'] : ['piano', 'names'];
	},
);

export const activeChordInputModeSelector = createSelector(
	[chordInputModeSelector, chordInputModesSelector],
	(mode, modes): ChordInputMode => (modes.includes(mode) ? mode : 'names'),
);

export const studyNotation = (answer: ChordMemoryAnswer, mode: ChordInputMode): ChordNotation =>
	mode === 'numerals' && answer.key ? 'romanNumerals' : (answer.notation ?? 'chordNames');

export const studiedChordMemoryAnswerSelector = createSelector(
	[currentChordMemoryAnswerSelector, chordInputModeSelector],
	(answer, mode) => answer && { ...answer, notation: studyNotation(answer, mode) },
);

export const showChordPadSelector = createSelector(
	[usesChordPadSelector, currentChordMemoryAnswerSelector],
	(usesPad, answer) => usesPad && !!answer,
);
