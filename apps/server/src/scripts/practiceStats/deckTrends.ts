import { calculateMedian } from 'MemoryFlashCore/src/lib/median';
import { roundToTenth } from 'MemoryFlashCore/src/lib/rounding';
import { getActivityDayKey } from 'MemoryFlashCore/src/redux/util/activityDay';
import { MedianHistory } from 'MemoryFlashCore/src/types/UserDeckStats';
import { DatedAttempt, distinct, firstTries, groupBy, shiftDay, weekStart } from './practiceDays';

export type WeekRow = {
	week: string;
	attempts: number;
	cards: number;
	firstTries: number;
	cleanFirstTries: number;
	firstTryMedian: number;
	deckMedian?: number;
	bpm?: [number, number];
};

const medianTime = (times: number[]) => roundToTenth(calculateMedian(times));

export const medianAsOf = (history: MedianHistory, day: string, timezone: string) =>
	[...history].reverse().find((h) => getActivityDayKey(new Date(h.date), timezone) <= day)
		?.median;

const bpmRange = (attempts: DatedAttempt[]): WeekRow['bpm'] => {
	const bpms = attempts.flatMap((a) => (a.timing ? [a.timing.bpm] : []));
	return bpms.length ? [Math.min(...bpms), Math.max(...bpms)] : undefined;
};

const weekRow = (week: string, attempts: DatedAttempt[], deckMedian?: number): WeekRow => {
	const tries = firstTries(attempts);
	return {
		week,
		attempts: attempts.length,
		cards: distinct(attempts.map((a) => a.cardId)).length,
		firstTries: tries.length,
		cleanFirstTries: tries.filter((a) => a.correct).length,
		firstTryMedian: medianTime(tries.map((a) => a.timeTaken)),
		deckMedian,
		bpm: bpmRange(attempts),
	};
};

export const weekRows = (
	attempts: DatedAttempt[],
	sinceWeek: string,
	deckMedianOn: (day: string) => number | undefined,
): WeekRow[] => {
	const recent = attempts.filter((a) => weekStart(a.day) >= sinceWeek);
	return [...groupBy(recent, (a) => weekStart(a.day))].map(([week, list]) =>
		weekRow(week, list, deckMedianOn(shiftDay(week, 6))),
	);
};

const triesByCard = (attempts: DatedAttempt[]) =>
	groupBy(firstTries(attempts), (a) => String(a.cardId));

export type FirstVsLatest = { cards: number; first: number; latest: number; faster: number };

export const firstVsLatest = (attempts: DatedAttempt[]): FirstVsLatest | undefined => {
	const pairs = [...triesByCard(attempts).values()]
		.filter((tries) => tries.length > 1)
		.map((tries) => [tries[0].timeTaken, tries[tries.length - 1].timeTaken]);
	if (!pairs.length) return undefined;
	return {
		cards: pairs.length,
		first: medianTime(pairs.map(([first]) => first)),
		latest: medianTime(pairs.map(([, latest]) => latest)),
		faster: pairs.filter(([first, latest]) => latest < first).length,
	};
};

export type CardTrail = { cardId: string; days: number; tries: DatedAttempt[] };

export const cardTrails = (attempts: DatedAttempt[], sinceDay: string, keep = 5): CardTrail[] =>
	[...triesByCard(attempts)]
		.filter(([, tries]) => tries[tries.length - 1].day >= sinceDay)
		.map(([cardId, tries]) => ({ cardId, days: tries.length, tries: tries.slice(-keep) }));
