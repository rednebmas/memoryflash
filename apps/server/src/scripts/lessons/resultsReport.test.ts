import { expect } from 'chai';
import { file, lessonFiles, passResult } from '../../services/testLesson';
import { resultsReport } from './resultsReport';
import { targetNames } from './targetNames';

const ZONE = 'America/Los_Angeles';
const at = (time: string) => new Date(`2026-11-30T${time}Z`);
const NAMES = {
	'2026-11-29': { title: 'Slip note on I, IV, V', targets: targetNames(lessonFiles()) },
};
const time = (id: string, targetId: string, seconds: number, targetKind: string) =>
	passResult(id, { kind: 'time', targetId, body: JSON.stringify({ seconds, targetKind }) });
const partial = (id: string, minute: string, pass: object, where: object) =>
	passResult(id, {
		at: at(`06:${minute}:00.000`),
		body: JSON.stringify({ pass: { tempo: 70, clickOn: true, ...pass }, ...where }),
	});

const WHOLE = [
	passResult('p-1', { at: at('06:05:00.000') }),
	passResult('p-2', {
		at: at('06:06:10.000'),
		body: '{"tempo":60,"clickOn":true,"share":0.778,"clean":false,"offMs":31.4,"missedBars":[2,3],"covered":2,"voicing":"3rd and 5th"}',
	}),
];
const PARTIAL = [
	partial(
		'b-1',
		'07',
		{ tempo: 60, share: 0.944, clean: true, offMs: 31.2, leadMs: -12, missedBars: [] },
		{ bars: { from: 1, to: 16 } },
	),
	partial(
		'l-1',
		'08',
		{ share: 0.41, clean: false, offMs: 40, missedBars: [7, 8] },
		{ bars: { from: 1, to: 16 }, leftAtBar: 9 },
	),
	partial(
		'b-2',
		'09',
		{ share: 0.5, clean: false, offMs: null, missedBars: [5] },
		{ bars: { from: 5, to: 5 } },
	),
	partial(
		'l-2',
		'10',
		{ clickOn: false, share: 0.25, clean: false, offMs: null, missedBars: [] },
		{ leftAtBar: 3 },
	),
];
const OTHERS = [
	passResult('p-3', {
		targetId: 'step-2',
		at: at('06:20:00.000'),
		device: "Sam's iPhone",
		body: '{"tempo":100,"clickOn":false,"share":1,"clean":true,"offMs":null,"covered":0}',
	}),
	time('t-2', 'free-play', 612, 'timer'),
	time('t-4', 'lesson', 900, 'open'),
	passResult('p-4', { lessonId: '2026-12-25', targetId: 'score-9', body: 'not json' }),
];
const TIMES = [time('t-1', 'score-1', 74, 'section'), time('t-3', 'score-1', 40, 'played')];
const along = { tempo: 60, playAlong: true };
const ALONG = [
	partial('k-1', '11', { ...along, share: 1, clean: true, offMs: 20, missedBars: [] }, {}),
	partial(
		'k-2',
		'12',
		{ ...along, share: 0.5, clean: false, offMs: null, missedBars: [2] },
		{ bars: { from: 1, to: 2 } },
	),
	partial(
		'k-3',
		'13',
		{ ...along, share: 0.2, clean: false, offMs: null, missedBars: [] },
		{ leftAtBar: 2 },
	),
];
const rightHand = { tempo: 88, offMs: 12, hands: ['right hand'] };
const ALONE = [
	partial(
		'h-1',
		'14',
		{ ...rightHand, share: 1, clean: true, missedBars: [] },
		{ bars: { from: 3, to: 3 } },
	),
	partial(
		'h-2',
		'15',
		{ ...rightHand, share: 0.714, clean: false, missedBars: [3] },
		{ bars: { from: 3, to: 3 } },
	),
	partial('h-3', '16', { ...rightHand, share: 1, clean: true, missedBars: [] }, {}),
	partial(
		'h-4',
		'17',
		{
			tempo: 88,
			share: 1,
			clean: true,
			offMs: 9,
			missedBars: [],
			hands: ['drum 42', 'drum 38'],
		},
		{},
	),
	partial(
		'h-5',
		'18',
		{ ...rightHand, share: 0.286, clean: false, missedBars: [] },
		{ leftAtBar: 2 },
	),
];

const report = (results = [...WHOLE, ...PARTIAL, ...TIMES, ...OTHERS]) =>
	resultsReport({ email: 'sam@riker.tech', results, names: NAMES, timeZone: ZONE }).split('\n');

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

	it('lists every time through and the time kept, lesson by lesson and section by section', () => {
		expect(report()).to.deep.equal([
			'Lesson results for sam@riker.tech: 4 passes, 2 clean  ·  on bars: 2 passes, 1 clean  ·  2 left unfinished  ·  0:00:40 at the keys, 0:11:26 running, 0:15:00 open',
			'2026-11-29  Slip note on I, IV, V',
			'   score-1  Key of C  2 passes, 1 clean  ·  on bars: 2 passes, 1 clean  ·  2 left unfinished  0:00:40 at the keys, 0:01:14 running',
			"     Sun, 29 Nov 2026, 22:05  whole section  ♩60  click on  100%  clean  18 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:06  whole section  ♩60  click on  2 beats covered  voicing 3rd and 5th  78%  not clean  31 ms from the click  missed bars 2, 3  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:07  bars 1–16  ♩60  click on  94%  clean  31 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:08  bars 1–16  ♩70  click on  41%  left at bar 9  40 ms from the click  missed bars 7, 8  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:09  bar 5  ♩70  click on  50%  not clean  missed bars 5  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:10  whole section  ♩70  click off  25%  left at bar 3  Sam's iPad",
			'   step-2  Improvise  1 pass, 1 clean',
			"     Sun, 29 Nov 2026, 22:20  whole section  ♩100  click off  0 beats covered  100%  clean  Sam's iPhone",
			'   free-play  Free play  0:10:12 running',
			'   lesson  0:15:00 open',
			'2026-12-25',
			'   score-9  1 pass, 0 clean',
			"     Sun, 29 Nov 2026, 22:05  whole section  ♩?  click ?  ?%  not clean  Sam's iPad",
		]);
	});

	it('never calls bars on repeat or a run he left a pass through the section', () => {
		const [title, , section] = report([...PARTIAL, ...TIMES]);
		expect(title).to.match(
			/: 0 passes, 0 clean {2}· {2}on bars: 2 passes, 1 clean {2}· {2}2 left/,
		);
		expect(section).to.match(
			/Key of C {2}0 passes, 0 clean {2}· {2}on bars: 2 passes, 1 clean/,
		);
	});

	it('keeps what he played with the keyboard playing along apart, and says so on each line', () => {
		const [title, , section, first, second] = report([...WHOLE, ...ALONG]);
		const counts =
			/ 2 passes, 1 clean {2}· {2}with the keyboard playing along: 2 passes, 1 clean {2}· {2}1 left unfinished$/;
		expect(title).to.match(counts);
		expect(section).to.match(counts);
		const lines = report([...ALONG]).slice(3);
		expect(lines).to.deep.equal([
			"     Sun, 29 Nov 2026, 22:11  whole section  ♩60  click on  keyboard playing along  100%  clean  20 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:12  bars 1–2  ♩60  click on  keyboard playing along  50%  not clean  missed bars 2  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:13  whole section  ♩60  click on  keyboard playing along  20%  left at bar 2  Sam's iPad",
		]);
		expect(first + second).to.not.contain('keyboard', 'he played those by himself');
	});

	it('keeps what he played with a hand left out apart, hand by hand, and names the hands on each line', () => {
		const [title, , section, first, second] = report([...WHOLE, ...ALONE]);
		const counts =
			/ 2 passes, 1 clean {2}· {2}right hand alone: 3 passes, 2 clean {2}· {2}drum 42 and drum 38 alone: 1 pass, 1 clean {2}· {2}1 left unfinished$/;
		expect(title).to.match(counts);
		expect(section).to.match(counts);
		expect(report([...ALONE]).slice(3)).to.deep.equal([
			"     Sun, 29 Nov 2026, 22:14  bar 3  ♩88  click on  right hand alone  100%  clean  12 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:15  bar 3  ♩88  click on  right hand alone  71%  not clean  12 ms from the click  missed bars 3  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:16  whole section  ♩88  click on  right hand alone  100%  clean  12 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:17  whole section  ♩88  click on  drum 42 and drum 38 alone  100%  clean  9 ms from the click  Sam's iPad",
			"     Sun, 29 Nov 2026, 22:18  whole section  ♩88  click on  right hand alone  29%  left at bar 2  12 ms from the click  Sam's iPad",
		]);
		expect(first + second).to.not.contain('alone', 'he played those with every hand');
	});

	it('counts a hand alone with the keyboard playing along among the passes the keyboard played along with', () => {
		const both = partial('h-6', '19', { ...rightHand, ...along, share: 1, clean: true }, {});
		const [title, , , line] = report([both]);
		expect(title).to.match(
			/: 0 passes, 0 clean {2}· {2}with the keyboard playing along: 1 pass, 1 clean$/,
		);
		expect(line).to.contain('keyboard playing along  right hand alone  100%');
	});

	it('names time at the keys, time running and time open, and never adds one to another', () => {
		const [title, , section] = report(TIMES);
		expect(title).to.equal(
			'Lesson results for sam@riker.tech: 0 passes, 0 clean  ·  0:00:40 at the keys, 0:01:14 running',
		);
		expect(section).to.equal('   score-1  Key of C  0:00:40 at the keys, 0:01:14 running');
		const open = report([time('t-4', 'lesson', 900, 'open'), ...TIMES]);
		expect(open[0]).to.match(/· {2}0:00:40 at the keys, 0:01:14 running, 0:15:00 open$/);
		expect(open[2]).to.equal('   lesson  0:15:00 open');
	});

	it('counts a section playing and a timer running as one kind, with time that names no kind', () => {
		const older = passResult('t-8', { kind: 'time', body: '{"seconds":5}' });
		const timer = time('t-2', 'score-1', 60, 'timer');
		const [title, , section] = report([...TIMES, older, timer]);
		expect(section).to.equal('   score-1  Key of C  0:00:40 at the keys, 0:02:19 running');
		expect(title).to.match(/· {2}0:00:40 at the keys, 0:02:19 running$/);
	});

	it('lists a kind of time it does not know under its own name', () => {
		const [, , section] = report([time('t-7', 'score-1', 5, 'paused'), ...TIMES]);
		expect(section).to.equal(
			'   score-1  Key of C  0:00:40 at the keys, 0:01:14 running, 0:00:05 paused',
		);
	});

	it('says so when there is nothing yet', () => {
		expect(resultsReport({ email: 'sam@riker.tech', results: [], names: {} })).to.equal(
			'Lesson results for sam@riker.tech: 0 passes, 0 clean',
		);
	});
});
