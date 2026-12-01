import { expect } from 'chai';
import { file, lessonFiles, passResult } from '../../services/testLesson';
import { resultsReport } from './resultsReport';
import { targetNames } from './targetNames';

const ZONE = 'America/Los_Angeles';
const at = (time: string) => new Date(`2026-11-30T${time}Z`);
const NAMES = {
	'2026-11-29': { title: 'Slip note on I, IV, V', targets: targetNames(lessonFiles()) },
};

const RESULTS = [
	passResult('p-1', { at: at('06:05:00.000') }),
	passResult('p-2', {
		at: at('06:06:10.000'),
		body: '{"tempo":60,"clickOn":true,"share":0.778,"clean":false,"offMs":31.4,"missedBars":[2,3],"covered":2}',
	}),
	passResult('t-1', {
		kind: 'time',
		at: at('06:04:00.000'),
		body: '{"seconds":74,"targetKind":"section"}',
	}),
	passResult('p-3', {
		targetId: 'step-2',
		at: at('06:20:00.000'),
		device: "Sam's iPhone",
		body: '{"tempo":100,"clickOn":false,"share":1,"clean":true,"offMs":null,"covered":0}',
	}),
	passResult('t-2', {
		kind: 'time',
		targetId: 'free-play',
		body: '{"seconds":612,"targetKind":"timer"}',
	}),
	passResult('p-4', { lessonId: '2026-12-25', targetId: 'score-9', body: 'not json' }),
];

describe('lesson results report', () => {
	it('reads the names of a lesson’s sections and timers out of its bundle', () => {
		expect(targetNames(lessonFiles())).to.deep.equal({
			'score-1': 'Key of C',
			'step-2': 'Improvise',
			'free-play': 'Free play',
		});
		expect(targetNames([file('lesson.json', '{ nope')])).to.deep.equal({});
		expect(targetNames([])).to.deep.equal({});
	});

	it('lists every pass and the time spent, lesson by lesson and section by section', () => {
		const report = resultsReport({
			email: 'sam@riker.tech',
			results: RESULTS,
			names: NAMES,
			timeZone: ZONE,
		});
		expect(report.split('\n')).to.deep.equal([
			'Lesson results for sam@riker.tech: 4 passes, 2 clean, 0:11:26 spent',
			'2026-11-29  Slip note on I, IV, V',
			'   score-1  Key of C  2 passes, 1 clean  0:01:14 spent',
			"     Sun, 29 Nov 2026, 22:05  ♩60  click on  100%  clean  18 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:06  ♩60  click on  2 beats covered  78%  not clean  31 ms from the click  missed bars 2, 3  Sam's iPad",
			'   step-2  Improvise  1 pass, 1 clean  0:00:00 spent',
			"     Sun, 29 Nov 2026, 22:20  ♩100  click off  0 beats covered  100%  clean  Sam's iPhone",
			'   free-play  Free play  0:10:12 spent',
			'2026-12-25',
			'   score-9  1 pass, 0 clean  0:00:00 spent',
			"     Sun, 29 Nov 2026, 22:05  ♩?  click ?  ?%  not clean  Sam's iPad",
		]);
	});

	it('keeps time played and time open apart from the time spent on each step', () => {
		const time = (id: string, targetId: string, body: string) =>
			passResult(id, { kind: 'time', targetId, at: at('06:04:00.000'), body });
		const report = resultsReport({
			email: 'sam@riker.tech',
			results: [
				time('t-1', 'score-1', '{"seconds":74,"targetKind":"section"}'),
				time('r-1', 'score-1', '{"seconds":50,"targetKind":"played"}'),
				time('r-2', 'free-play', '{"seconds":20,"targetKind":"played"}'),
				time('o-1', 'lesson', '{"seconds":600,"targetKind":"open"}'),
			],
			names: NAMES,
		});
		expect(report.split('\n')).to.deep.equal([
			'Lesson results for sam@riker.tech: 0 passes, 0 clean, 0:01:14 spent, 0:01:10 played',
			'2026-11-29  Slip note on I, IV, V  0:01:10 played  0:10:00 open',
			'   score-1  Key of C  0:01:14 spent  0:00:50 played',
			'   free-play  Free play  0:00:00 spent  0:00:20 played',
		]);
	});

	it('says so when there is nothing yet', () => {
		expect(resultsReport({ email: 'sam@riker.tech', results: [], names: {} })).to.equal(
			'Lesson results for sam@riker.tech: 0 passes, 0 clean, 0:00:00 spent',
		);
	});
});
