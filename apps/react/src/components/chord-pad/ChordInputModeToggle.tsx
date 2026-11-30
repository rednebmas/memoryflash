import React from 'react';
import { useAppDispatch, useAppSelector } from 'MemoryFlashCore/src/redux/store';
import { ChordInputMode, settingsActions } from 'MemoryFlashCore/src/redux/slices/settingsSlice';
import { saveSetting } from 'MemoryFlashCore/src/redux/actions/save-setting-action';
import {
	activeChordInputModeSelector,
	chordInputModesSelector,
} from 'MemoryFlashCore/src/redux/selectors/chordInputModeSelector';
import { SegmentedPicker } from '../ui/SegmentedPicker';

const MODE_TEXT: Record<ChordInputMode, string> = {
	piano: 'Piano',
	names: 'Chord names',
	numerals: 'Roman numerals',
};

export const ChordInputModeToggle: React.FC = () => {
	const dispatch = useAppDispatch();
	const mode = useAppSelector(activeChordInputModeSelector);
	const modes = useAppSelector(chordInputModesSelector);
	if (!modes.length) return null;
	return (
		<SegmentedPicker
			options={modes.map((value) => ({ value, text: MODE_TEXT[value] }))}
			value={mode}
			onChange={(value) => dispatch(saveSetting(settingsActions.setChordInputMode(value)))}
		/>
	);
};
