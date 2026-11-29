import { getActivityDayKey } from 'MemoryFlashCore/src/redux/util/activityDay';
import { oneDayInMillis } from 'MemoryFlashCore/src/redux/util/dates';
import { AttemptMongo } from 'MemoryFlashCore/src/types/Attempt';

export type PracticeAttempt = Pick<
	AttemptMongo,
	'cardId' | 'deckId' | 'correct' | 'timeTaken' | 'attemptedAt' | 'timing' | 'scheduler'
>;
export type DatedAttempt = PracticeAttempt & { day: string };

export const withDays = (attempts: PracticeAttempt[], timezone: string): DatedAttempt[] =>
	attempts.map((a) => ({ ...a, day: getActivityDayKey(a.attemptedAt, timezone) }));

export const shiftDay = (day: string, days: number) =>
	new Date(Date.parse(`${day}T00:00:00Z`) + days * oneDayInMillis).toISOString().slice(0, 10);

export const weekStart = (day: string) => {
	const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
	return shiftDay(day, -((weekday + 6) % 7));
};

export const groupBy = <T>(items: T[], key: (item: T) => string) => {
	const groups = new Map<string, T[]>();
	items.forEach((item) => groups.set(key(item), [...(groups.get(key(item)) ?? []), item]));
	return groups;
};

export const distinct = (values: PracticeAttempt['cardId'][]) => [...new Set(values.map(String))];

export const firstTries = (attempts: DatedAttempt[]) => {
	const seen = new Set<string>();
	return attempts.filter((a) => {
		const key = `${a.cardId}|${a.day}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};

export type DayRow = {
	day: string;
	attempts: number;
	secondsOnCards: number;
	first?: Date;
	last?: Date;
	deckIds: string[];
};

const dayRow = (day: string, attempts: DatedAttempt[]): DayRow => ({
	day,
	attempts: attempts.length,
	secondsOnCards: attempts.reduce((total, a) => total + a.timeTaken, 0),
	first: attempts[0]?.attemptedAt,
	last: attempts[attempts.length - 1]?.attemptedAt,
	deckIds: distinct(attempts.map((a) => a.deckId)),
});

export const dayRows = (attempts: DatedAttempt[], today: string, count: number): DayRow[] => {
	const byDay = groupBy(attempts, (a) => a.day);
	return Array.from({ length: count }, (_, i) => shiftDay(today, -i)).map((day) =>
		dayRow(day, byDay.get(day) ?? []),
	);
};
