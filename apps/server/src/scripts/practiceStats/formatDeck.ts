import { UserDeckStatsMongo } from 'MemoryFlashCore/src/types/UserDeckStats';
import { CardTrail, cardTrails, firstVsLatest, medianAsOf, WeekRow, weekRows } from './deckTrends';
import { DatedAttempt } from './practiceDays';

export type DeckStats = Pick<
	UserDeckStatsMongo,
	'medianTimeTaken' | 'medianHistory' | 'rhythmLadder'
>;
export type DeckView = {
	name: string;
	cardCount: number;
	stats?: DeckStats;
	attempts: DatedAttempt[];
};
export type DeckWindow = { timezone: string; sinceWeek: string; sinceDay: string; days: number };

export const secs = (seconds: number) => `${seconds.toFixed(1)}s`;
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
export const lastDay = (deck: DeckView) => deck.attempts[deck.attempts.length - 1].day;

const optional = (seconds?: number) => (seconds === undefined ? '-' : secs(seconds));
const bpmText = (bpm: WeekRow['bpm']) =>
	!bpm ? '-' : bpm[0] === bpm[1] ? `${bpm[0]}` : `${bpm[0]}-${bpm[1]}`;

const COLUMNS: [string, (row: WeekRow) => string][] = [
	['week of', (r) => r.week],
	['attempts', (r) => `${r.attempts}`],
	['cards', (r) => `${r.cards}`],
	['clean 1st tries', (r) => `${r.cleanFirstTries}/${r.firstTries}`],
	['1st-try median', (r) => secs(r.firstTryMedian)],
	['app deck median', (r) => optional(r.deckMedian)],
	['bpm', (r) => bpmText(r.bpm)],
];

const tableLine = (cells: string[]) =>
	`  ${cells.map((c, i) => c.padStart(Math.max(COLUMNS[i][0].length, 10))).join('  ')}`;

const headline = ({ name, cardCount, stats, attempts }: DeckView) => {
	const last = attempts[attempts.length - 1];
	return [
		`${name}: ${count(cardCount, 'card')}`,
		`${count(attempts.length, 'attempt')} since ${attempts[0].day}`,
		`last ${last.day}`,
		...(last.scheduler ? [`${last.scheduler} scheduler`] : []),
		...(stats?.rhythmLadder ? [`tempo ladder at ${stats.rhythmLadder.bpm} bpm`] : []),
		`app median now ${optional(stats?.medianTimeTaken || undefined)}`,
	].join(', ');
};

const progressText = (attempts: DatedAttempt[]) => {
	const p = firstVsLatest(attempts);
	if (!p) return 'no card played on two different days yet';
	const change = `1st-try median ${secs(p.first)} -> ${secs(p.latest)}`;
	return `same cards, first day vs latest day: ${change} over ${count(p.cards, 'card')}, ${p.faster} faster`;
};

const trailLine = (trail: CardTrail, label: string) => {
	const tries = trail.tries.map((a) => `${a.day} ${secs(a.timeTaken)}${a.correct ? '' : ' x'}`);
	return `    ${label.slice(0, 60)} (${count(trail.days, 'day')}): ${tries.join(', ')}`;
};

export const olderDeckLine = (deck: DeckView) =>
	`  ${headline(deck)}; ${progressText(deck.attempts)}`;

export const deckSection = (
	deck: DeckView,
	window: DeckWindow,
	labelOf: (cardId: string) => string,
) => {
	const history = deck.stats?.medianHistory ?? [];
	const rows = weekRows(deck.attempts, window.sinceWeek, (day) =>
		medianAsOf(history, day, window.timezone),
	);
	const trails = cardTrails(deck.attempts, window.sinceDay);
	return [
		headline(deck),
		tableLine(COLUMNS.map(([title]) => title)),
		...rows.map((row) => tableLine(COLUMNS.map(([, value]) => value(row)))),
		`  ${progressText(deck.attempts)}`,
		...(trails.length ? [`  cards played in the last ${window.days} days:`] : []),
		...trails.map((trail) => trailLine(trail, labelOf(trail.cardId))),
	];
};
