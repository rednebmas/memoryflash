import { expect } from 'chai';
import { cardTrails, firstVsLatest, medianAsOf, weekRows } from './deckTrends';
import { attempt, dated, MISS, TIMEZONE } from './testAttempts';

const timing = (bpm: number) => ({ timing: { bpm, strictness: 'normal' as const, offsetsMs: [] } });

const HISTORY = [
	{ median: 30, date: new Date('2026-11-10T20:00:00Z') },
	{ median: 22.1, date: new Date('2026-11-27T18:20:00Z') },
	{ median: 20, date: new Date('2026-12-01T18:20:00Z') },
];

describe('deck trends', () => {
	it('reads the app deck median as it stood at the end of a day', () => {
		expect(medianAsOf(HISTORY, '2026-11-29', TIMEZONE)).to.equal(22.1);
		expect(medianAsOf(HISTORY, '2026-11-26', TIMEZONE)).to.equal(30);
		expect(medianAsOf(HISTORY, '2026-11-01', TIMEZONE)).to.equal(undefined);
	});

	it('summarises each week from first tries, leaving out repeats after a miss', () => {
		const rows = weekRows(
			dated([
				attempt('a', '2026-11-16T09:00', 40),
				attempt('a', '2026-11-27T09:00', 50, MISS),
				attempt('a', '2026-11-27T09:01', 9),
				attempt('b', '2026-11-27T09:02', 20),
				attempt('a', '2026-11-28T09:00', 30, { ...MISS, ...timing(80) }),
				attempt('a', '2026-11-28T09:01', 12, timing(85)),
			]),
			'2026-11-23',
			(day) => medianAsOf(HISTORY, day, TIMEZONE),
		);

		expect(rows).to.deep.equal([
			{
				week: '2026-11-23',
				attempts: 5,
				cards: 2,
				firstTries: 3,
				cleanFirstTries: 1,
				firstTryMedian: 30,
				deckMedian: 22.1,
				bpm: [80, 85],
			},
		]);
	});

	it('leaves bpm empty when no attempt was timed', () => {
		const [row] = weekRows(dated([attempt('a', '2026-11-27T09:00', 5)]), '2026-11-23', () => 1);

		expect(row.bpm).to.equal(undefined);
	});

	it('compares the first and latest day of cards played on two or more days', () => {
		const progress = firstVsLatest(
			dated([
				attempt('a', '2026-11-01T09:00', 40),
				attempt('b', '2026-11-01T09:01', 10),
				attempt('c', '2026-11-01T09:02', 60),
				attempt('a', '2026-11-27T09:00', 50, MISS),
				attempt('a', '2026-11-27T09:01', 9),
				attempt('a', '2026-11-28T09:00', 20),
				attempt('b', '2026-11-28T09:01', 14),
			]),
		);

		expect(progress).to.deep.equal({ cards: 2, first: 25, latest: 17, faster: 1 });
	});

	it('has no first-versus-latest comparison until a card comes back on another day', () => {
		const sameDay = [attempt('a', '2026-11-27T09:00', 50), attempt('a', '2026-11-27T09:01', 9)];

		expect(firstVsLatest(dated(sameDay))).to.equal(undefined);
	});

	it('trails the latest first tries of cards played since a day', () => {
		const trails = cardTrails(
			dated([
				attempt('old', '2026-10-01T09:00', 5),
				attempt('a', '2026-11-01T09:00', 40),
				attempt('a', '2026-11-27T09:00', 50, MISS),
				attempt('a', '2026-11-28T09:00', 20),
			]),
			'2026-11-16',
			2,
		);

		expect(trails.map((t) => [t.cardId, t.days])).to.deep.equal([['a', 3]]);
		expect(trails[0].tries.map((a) => a.timeTaken)).to.deep.equal([50, 20]);
	});
});
