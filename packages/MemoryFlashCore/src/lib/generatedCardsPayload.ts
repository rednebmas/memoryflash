import { Answer, AnswerType, ChordMemoryAnswer } from '../types/Cards';
import { GeneratedCard, GeneratedChordCard } from '../types/GeneratedCards';
import { chordMemoryQuestion, getDefaultChordMemoryChord } from './chordTones';

const chordMemoryAnswer = (card: GeneratedChordCard): ChordMemoryAnswer => ({
	type: AnswerType.ChordMemory,
	chords: card.chords.map(getDefaultChordMemoryChord),
	key: card.key,
	notation: card.notation,
});

const questionFor = (card: GeneratedCard) =>
	card.type === 'Chord Memory' ? chordMemoryQuestion(card.prompt, card.key) : card.question;

const answerFor = (card: GeneratedCard): Answer =>
	card.type === 'Chord Memory' ? chordMemoryAnswer(card) : { type: AnswerType.ExactMulti };

export const generatedCardsPayload = (cards: GeneratedCard[]) => ({
	questions: cards.map(questionFor),
	answers: cards.map(answerFor),
});
