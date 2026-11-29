import { DatedAttempt, PracticeAttempt, withDays } from './practiceDays';

export const TIMEZONE = 'America/Los_Angeles';

export const attempt = (
	cardId: string,
	localTime: string,
	timeTaken: number,
	fields: Partial<PracticeAttempt> = {},
): PracticeAttempt => ({
	cardId,
	deckId: 'deck',
	correct: true,
	timeTaken,
	attemptedAt: new Date(`${localTime}:00-08:00`),
	...fields,
});

export const dated = (attempts: PracticeAttempt[]): DatedAttempt[] => withDays(attempts, TIMEZONE);

export const MISS = { correct: false };
