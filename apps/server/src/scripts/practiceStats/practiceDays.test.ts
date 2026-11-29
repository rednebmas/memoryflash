import { expect } from 'chai';
import { dayRows, firstTries, shiftDay, weekStart } from './practiceDays';
import { attempt, dated, MISS } from './testAttempts';

describe('practice days', () => {
	it('counts an attempt before 3am toward the previous day, as the streak does', () => {
		const days = dated([
			attempt('a', '2026-11-28T22:48', 5),
			attempt('a', '2026-11-29T02:30', 5),
			attempt('a', '2026-11-29T03:30', 5),
		]).map((a) => a.day);

		expect(days).to.deep.equal(['2026-11-28', '2026-11-28', '2026-11-29']);
	});

	it('starts weeks on Monday', () => {
		expect(weekStart('2026-11-29')).to.equal('2026-11-23');
		expect(weekStart('2026-11-23')).to.equal('2026-11-23');
		expect(shiftDay('2026-11-23', -49)).to.equal('2026-10-05');
	});

	it('keeps only the first attempt at each card on each day', () => {
		const tries = firstTries(
			dated([
				attempt('a', '2026-11-27T09:00', 50, MISS),
				attempt('a', '2026-11-27T09:01', 9),
				attempt('b', '2026-11-27T09:02', 20),
				attempt('a', '2026-11-28T09:00', 22),
			]),
		);

		expect(tries.map((a) => a.timeTaken)).to.deep.equal([50, 20, 22]);
	});

	it('lists each of the last days, newest first, with time on cards and decks', () => {
		const rows = dayRows(
			dated([
				attempt('a', '2026-11-27T09:00', 40, { deckId: 'songs' }),
				attempt('b', '2026-11-27T09:05', 20, { deckId: 'voicings' }),
				attempt('a', '2026-11-27T09:06', 30, { deckId: 'songs' }),
			]),
			'2026-11-28',
			3,
		);

		expect(rows.map((r) => r.day)).to.deep.equal(['2026-11-28', '2026-11-27', '2026-11-26']);
		expect(rows[0]).to.include({ attempts: 0, secondsOnCards: 0 });
		expect(rows[0].first).to.equal(undefined);
		expect(rows[1]).to.include({ attempts: 3, secondsOnCards: 90 });
		expect(rows[1].deckIds).to.deep.equal(['songs', 'voicings']);
		expect(rows[1].last?.toISOString()).to.equal('2026-11-27T17:06:00.000Z');
	});
});
