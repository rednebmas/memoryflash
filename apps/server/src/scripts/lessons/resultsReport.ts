import { LessonResultFields } from '../../models/LessonResult';
import { durationText, startText } from '../midiRecordings/sessionLines';
import { groupBy } from '../practiceStats/practiceDays';
import { counted } from './bundleLines';
import { Played, playedOf, timeOf } from './resultBodies';

export type LessonNames = { title: string; targets: Record<string, string> };
export type ResultsData = {
	email: string;
	results: LessonResultFields[];
	names: Record<string, LessonNames>;
	timeZone?: string;
};

/** What each kind of time is called. A section playing and a timer running are one kind. */
const TIME_LABELS: Record<string, string> = {
	played: 'at the keys',
	section: 'running',
	timer: 'running',
	open: 'open',
};

const isPass = ({ kind }: LessonResultFields) => kind === 'pass';
const wasLeft = ({ leftAtBar }: Played) => leftAtBar !== undefined;
const playedAlong = ({ pass }: Played) => pass.playAlong === true;
/** The hands he played when they were not every hand, such as `right hand alone`. Empty for every hand. */
const handsAlone = ({ pass }: Played) => (pass.hands ? `${pass.hands.join(' and ')} alone` : '');

const tally = (passes: Played[]) =>
	`${counted(passes.length, 'pass', 'passes')}, ${passes.filter((p) => p.pass.clean).length} clean`;

/**
 * Passes through the section, then what never counts toward it: bars on repeat, what he played with a hand
 * left out, hand by hand, what he played with the keyboard playing the notes along with him, and runs he left.
 */
const tallyText = (results: LessonResultFields[]) => {
	const played = results.filter(isPass).map(playedOf);
	const ended = played.filter((p) => !wasLeft(p));
	const byHimself = ended.filter((p) => !playedAlong(p));
	const everyHand = byHimself.filter((p) => !handsAlone(p));
	const along = ended.filter(playedAlong);
	const onBars = everyHand.filter((p) => p.bars);
	const left = played.length - ended.length;
	return [
		tally(everyHand.filter((p) => !p.bars)),
		...(onBars.length ? [`on bars: ${tally(onBars)}`] : []),
		...[...groupBy(byHimself.filter(handsAlone), handsAlone)].map(
			([hands, its]) => `${hands}: ${tally(its)}`,
		),
		...(along.length ? [`with the keyboard playing along: ${tally(along)}`] : []),
		...(left ? [`${left} left unfinished`] : []),
	].join('  ·  ');
};

/** Each kind of time by itself. They overlap (the lesson is open while a section runs), so no sum. */
const timeText = (results: LessonResultFields[]) => {
	const totals = new Map(Object.values(TIME_LABELS).map((label): [string, number] => [label, 0]));
	const times = results.filter((result) => !isPass(result)).map(timeOf);
	times.forEach(({ seconds, targetKind }) => {
		const label = TIME_LABELS[targetKind] ?? targetKind;
		totals.set(label, (totals.get(label) ?? 0) + seconds);
	});
	return [...totals]
		.filter(([, seconds]) => seconds > 0)
		.map(([label, seconds]) => `${durationText(seconds)} ${label}`)
		.join(', ');
};

const barsText = ({ bars }: Played) => {
	if (!bars) return 'whole section';
	return bars.from === bars.to ? `bar ${bars.from}` : `bars ${bars.from}–${bars.to}`;
};

const endText = (played: Played) => {
	if (wasLeft(played)) return `left at bar ${played.leftAtBar}`;
	return played.pass.clean ? 'clean' : 'not clean';
};

const passLine = (result: LessonResultFields, timeZone?: string) => {
	const played = playedOf(result);
	const { tempo, clickOn, share, offMs, missedBars, covered, voicing } = played.pass;
	return [
		'   ',
		startText(result.at, timeZone),
		barsText(played),
		`♩${tempo ?? '?'}`,
		clickOn === undefined ? 'click ?' : `click ${clickOn ? 'on' : 'off'}`,
		...(playedAlong(played) ? ['keyboard playing along'] : []),
		...present(handsAlone(played)),
		...(covered === undefined ? [] : [counted(covered, 'beat covered', 'beats covered')]),
		...(voicing === undefined ? [] : [`voicing ${voicing}`]),
		share === undefined ? '?%' : `${Math.round(share * 100)}%`,
		endText(played),
		...(offMs == null ? [] : [`${Math.round(offMs)} ms from the click`]),
		...(missedBars?.length ? [`missed bars ${missedBars.join(', ')}`] : []),
		result.device,
	].join('  ');
};

const present = (...texts: string[]) => texts.filter(Boolean);

const targetLines = (targetId: string, results: LessonResultFields[], data: ResultsData) => {
	const name = data.names[results[0].lessonId]?.targets[targetId];
	const passes = results.filter(isPass);
	const tallied = passes.length ? tallyText(results) : '';
	return [
		[' ', targetId, ...present(name ?? '', tallied, timeText(results))].join('  '),
		...passes.map((pass) => passLine(pass, data.timeZone)),
	];
};

const lessonLines = (lessonId: string, results: LessonResultFields[], data: ResultsData) => {
	const title = data.names[lessonId]?.title;
	const targets = [...groupBy(results, (result) => result.targetId)];
	return [
		[lessonId, ...(title ? [title] : [])].join('  '),
		...targets.flatMap(([targetId, its]) => targetLines(targetId, its, data)),
	];
};

/** Every time through and the time kept, lesson by lesson and section by section, oldest first. */
export const resultsReport = (data: ResultsData) => {
	const { email, results } = data;
	const totals = present(tallyText(results), timeText(results)).join('  ·  ');
	const lessons = [...groupBy(results, (result) => result.lessonId)];
	return [
		`Lesson results for ${email}: ${totals}`,
		...lessons.flatMap(([id, its]) => lessonLines(id, its, data)),
	].join('\n');
};
