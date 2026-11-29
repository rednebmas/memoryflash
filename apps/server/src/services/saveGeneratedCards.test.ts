import { expect } from 'chai';
import { Types } from 'mongoose';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { AnswerType, ChordMemoryAnswer } from 'MemoryFlashCore/src/types/Cards';
import { GeneratedCard } from 'MemoryFlashCore/src/types/GeneratedCards';
import { Deck } from '../models/Deck';
import { saveGeneratedCards } from './aiCardService';
import { createCourse } from './coursesService';
import { createDeck } from './deckService';

const chordCard: GeneratedCard = {
	type: 'Chord Memory',
	prompt: '[Chorus] Wild Horses',
	chords: ['Am', 'C', 'D/F#'],
	key: 'G',
	notation: 'chordNames',
	patternId: 'A',
	invalidChords: [],
};

describe('saveGeneratedCards', () => {
	setupDBConnectionForTesting();

	const newDeck = async () => {
		const userId = new Types.ObjectId().toString();
		const course = await createCourse('Songs', userId);
		const deck = await createDeck(course._id.toString(), 'Pop');
		return { userId, deckId: deck._id.toString() };
	};

	it('saves a generated chord card with its prompt and chord tones', async () => {
		const { userId, deckId } = await newDeck();

		const [card] = await saveGeneratedCards(deckId, [chordCard], userId);

		const answer = card.answer as ChordMemoryAnswer;
		expect(answer.type).to.equal(AnswerType.ChordMemory);
		expect(answer.chords.map((c) => c.chordName)).to.deep.equal(['Am', 'C', 'D/F#']);
		expect(answer.chords[0].requiredTones).to.deep.equal(['A', 'C', 'E']);
		expect(card.question.presentationModes).to.deep.equal([
			{ id: 'Text Prompt', text: '[Chorus] Wild Horses' },
		]);
		expect((await Deck.findById(deckId))?.cardCount).to.equal(1);
	});

	it('refuses an empty selection', async () => {
		const { userId, deckId } = await newDeck();
		let message = '';
		await saveGeneratedCards(deckId, [], userId).catch((e) => (message = e.msg));
		expect(message).to.equal('Choose at least one card');
	});
});
