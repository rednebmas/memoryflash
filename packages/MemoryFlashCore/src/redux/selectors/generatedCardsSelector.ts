import { createSelector } from '@reduxjs/toolkit';
import { ReduxState } from '../store';
import { GenerationStage } from '../../types/GeneratedCards';
import { Generation } from '../slices/generatedCardsSlice';
import { generatedCardsPayload } from '../../lib/generatedCardsPayload';

export const selectedGeneratedCardsSelector = createSelector(
	[(state: ReduxState) => state.generatedCards],
	({ song, selected }) => (song?.cards ?? []).filter((_, i) => selected[i]),
);

export const generatedCardsPayloadSelector = createSelector(
	[selectedGeneratedCardsSelector],
	generatedCardsPayload,
);

const uploadingText = ({ hasImage, uploadPercent }: Generation) =>
	`${hasImage ? 'Uploading photo' : 'Sending'}… ${uploadPercent}%`;

const STAGE_TEXT: Record<GenerationStage, (g: Generation) => string> = {
	uploading: uploadingText,
	generating: () => 'Generating… this usually takes about a minute',
	building: () => 'Building previews…',
};

export const generationStatusSelector = (state: ReduxState) => {
	const generation = state.generatedCards.generation;
	return generation && STAGE_TEXT[generation.stage](generation);
};
