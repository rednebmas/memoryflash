import { ChordMemoryValidatorEngine } from '../../lib/ChordMemoryValidatorEngine';
import { studiedChordMemoryAnswerSelector } from '../selectors/chordInputModeSelector';
import { SyncAppThunk } from '../store';

export const answerChordSymbol =
	(symbol: string, onResult: (correct: boolean) => void): SyncAppThunk =>
	(dispatch, getState) => {
		const state = getState();
		const answer = studiedChordMemoryAnswerSelector(state);
		if (!answer) return;
		const engine = new ChordMemoryValidatorEngine(answer.chords);
		const correct = engine.handleSymbol(
			symbol,
			answer.notation,
			state.scheduler.multiPartCardIndex,
			dispatch,
			answer.key,
		);
		onResult(correct);
	};
