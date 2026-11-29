import { dayGap, getActivityDayKey } from 'MemoryFlashCore/src/redux/util/activityDay';
import { roundToTenth } from 'MemoryFlashCore/src/lib/rounding';
import { UserStatsMongo } from 'MemoryFlashCore/src/types/UserStats';
import { count, deckSection, DeckStats, DeckView, lastDay, olderDeckLine } from './formatDeck';
import {
	DatedAttempt,
	DayRow,
	dayRows,
	groupBy,
	PracticeAttempt,
	shiftDay,
	weekStart,
	withDays,
} from './practiceDays';

export type DeckInfo = { id: string; name: string; cardCount: number; stats?: DeckStats };
export type PracticeData = {
	email: string;
	timezone: string;
	streak?: Pick<UserStatsMongo, 'currentStreak' | 'longestStreak' | 'lastActivityDate'>;
	attempts: PracticeAttempt[];
	decks: DeckInfo[];
	cardLabels: Record<string, string>;
};
export type ReportOptions = { days: number; weeks: number; now: Date };

const LEGEND = [
	'How to read this:',
	'  Times are timeTaken as the app records it: seconds from a card appearing (or being restarted)',
	'  until its answer is completed, capped at 60. Clean = no wrong note, and in time with rhythm on.',
	'  1st try = the first attempt at a card on a practice day; x marks one that was not clean.',
	'  App deck median = the number the app shows: the median over cards of the latest clean time',
	'  on each card, as it stood at the end of that week. On cards = the sum of timeTaken that day.',
];

const weekday = (day: string) =>
	new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });

const clock = (date: Date, timeZone: string) =>
	date.toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });

const dayLine = (row: DayRow, timezone: string, deckName: (id: string) => string) => {
	const label = `  ${weekday(row.day)} ${row.day}`;
	if (!row.first || !row.last) return `${label}  -`;
	return [
		label,
		`${clock(row.first, timezone)}-${clock(row.last, timezone)}`,
		`${roundToTenth(row.secondsOnCards / 60)} min on cards`,
		count(row.attempts, 'attempt'),
		row.deckIds.map(deckName).join(', '),
	].join('  ');
};

const header = (data: PracticeData, attempts: DatedAttempt[], today: string, now: Date) => {
	const newest = attempts[attempts.length - 1];
	const { streak, timezone } = data;
	return [
		`MemoryFlash practice for ${data.email}: ${attempts.length} attempts, times in ${timezone}, a practice day runs 3am to 3am`,
		`Today is ${weekday(today)} ${today} ${clock(now, timezone)}`,
		`Newest attempt: ${weekday(newest.day)} ${newest.day} ${clock(newest.attemptedAt, timezone)}, ${count(dayGap(newest.day, today), 'day')} ago`,
		...(streak
			? [
					`App streak: ${count(streak.currentStreak, 'day')} as of ${streak.lastActivityDate}, longest ${streak.longestStreak}`,
				]
			: []),
	];
};

const deckViews = (data: PracticeData, attempts: DatedAttempt[]): DeckView[] => {
	const byDeck = groupBy(attempts, (a) => String(a.deckId));
	return data.decks
		.flatMap((deck) => {
			const list = byDeck.get(deck.id);
			return list ? [{ ...deck, attempts: list }] : [];
		})
		.sort((a, b) => lastDay(b).localeCompare(lastDay(a)));
};

export const practiceReport = (data: PracticeData, { days, weeks, now }: ReportOptions) => {
	const { timezone } = data;
	const attempts = withDays(data.attempts, timezone);
	if (!attempts.length) return `MemoryFlash practice for ${data.email}: no attempts recorded`;
	const today = getActivityDayKey(now, timezone);
	const sinceWeek = shiftDay(weekStart(today), -7 * (weeks - 1));
	const window = { timezone, sinceWeek, sinceDay: shiftDay(today, 1 - days), days };
	const decks = deckViews(data, attempts);
	const isRecent = (deck: DeckView) => weekStart(lastDay(deck)) >= sinceWeek;
	const deckName = (id: string) => data.decks.find((d) => d.id === id)?.name ?? id;
	const labelOf = (cardId: string) => data.cardLabels[cardId] ?? `card ${cardId}`;
	return [
		...header(data, attempts, today, now),
		`\nLast ${days} days:`,
		...dayRows(attempts, today, days).map((row) => dayLine(row, timezone, deckName)),
		`\nDecks practiced in the last ${weeks} weeks, one row per week with practice:`,
		...decks.filter(isRecent).flatMap((deck) => ['', ...deckSection(deck, window, labelOf)]),
		`\nDecks not practiced in the last ${weeks} weeks:`,
		...decks.filter((deck) => !isRecent(deck)).map(olderDeckLine),
		'',
		...LEGEND,
	].join('\n');
};
