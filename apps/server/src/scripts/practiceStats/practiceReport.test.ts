import { expect } from 'chai';
import { PracticeData, practiceReport } from './practiceReport';
import { attempt, MISS, TIMEZONE } from './testAttempts';

const songs = { deckId: 'songs', scheduler: 'recall' as const };
const voicings = { deckId: 'voicings' };

const DATA: PracticeData = {
	email: 'sam@example.com',
	timezone: TIMEZONE,
	streak: { currentStreak: 2, longestStreak: 5, lastActivityDate: '2026-11-28' },
	attempts: [
		attempt('v1', '2026-06-01T20:00', 12, voicings),
		attempt('v1', '2026-06-02T20:00', 8, voicings),
		attempt('verse', '2026-11-27T08:58', 55.3, { ...songs, ...MISS }),
		attempt('verse', '2026-11-27T08:59', 9, songs),
		attempt('verse', '2026-11-28T22:42', 22.3, { ...songs, ...MISS }),
	],
	decks: [
		{ id: 'voicings', name: 'Three Note Voicings', cardCount: 14 },
		{
			id: 'songs',
			name: 'Pop Chord Memory',
			cardCount: 1,
			stats: {
				medianTimeTaken: 9,
				medianHistory: [{ median: 9, date: new Date('2026-11-27T16:59:00Z') }],
			},
		},
	],
	cardLabels: { verse: '[Verse] Wild Horses' },
};

const report = (data = DATA) =>
	practiceReport(data, { days: 3, weeks: 8, now: new Date('2026-11-29T15:43:00-08:00') });

describe('practice report', () => {
	it('shows how stale the data is', () => {
		expect(report()).to.include('Today is Sun 2026-11-29 15:43');
		expect(report()).to.include('Newest attempt: Sat 2026-11-28 22:42, 1 day ago');
		expect(report()).to.include('App streak: 2 days as of 2026-11-28, longest 5');
	});

	it('lists every recent day, practiced or not', () => {
		expect(report()).to.include(
			[
				'Last 3 days:',
				'  Sun 2026-11-29  -',
				'  Sat 2026-11-28  22:42-22:42  0.4 min on cards  1 attempt  Pop Chord Memory',
				'  Fri 2026-11-27  08:58-08:59  1.1 min on cards  2 attempts  Pop Chord Memory',
			].join('\n'),
		);
	});

	it('gives a recently practiced deck its weekly rows and card trails', () => {
		const text = report();

		expect(text).to.include(
			'Pop Chord Memory: 1 card, 3 attempts since 2026-11-27, last 2026-11-28, recall scheduler, app median now 9.0s',
		);
		expect(text).to.match(/2026-11-23 +3 +1 +0\/2 +38\.8s +9\.0s +-\n/);
		expect(text).to.include(
			'same cards, first day vs latest day: 1st-try median 55.3s -> 22.3s over 1 card, 1 faster',
		);
		expect(text).to.include(
			'    [Verse] Wild Horses (2 days): 2026-11-27 55.3s x, 2026-11-28 22.3s x',
		);
	});

	it('keeps decks last practiced before the window to one line', () => {
		expect(report()).to.include(
			[
				'Decks not practiced in the last 8 weeks:',
				'  Three Note Voicings: 14 cards, 2 attempts since 2026-06-01, last 2026-06-02, app median now -; same cards',
			].join('\n'),
		);
	});

	it('says so when nothing has been recorded', () => {
		expect(report({ ...DATA, attempts: [] })).to.equal(
			'MemoryFlash practice for sam@example.com: no attempts recorded',
		);
	});
});
