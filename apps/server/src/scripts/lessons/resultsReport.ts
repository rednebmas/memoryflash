import { z } from 'zod';
import { LessonResultFields } from '../../models/LessonResult';
import { durationText, startText } from '../midiRecordings/sessionLines';
import { groupBy } from '../practiceStats/practiceDays';
import { counted } from './bundleLines';

export type LessonNames = { title: string; targets: Record<string, string> };
export type ResultsData = {
	email: string;
	results: LessonResultFields[];
	names: Record<string, LessonNames>;
	timeZone?: string;
};

const zPass = z
	.object({
		tempo: z.number(),
		clickOn: z.boolean(),
		share: z.number(),
		clean: z.boolean(),
		offMs: z.number().nullable(),
		missedBars: z.array(z.number()),
		covered: z.number(),
	})
	.partial();
const zTime = z.object({ seconds: z.number() }).partial();

const json = (body: string): object => {
	try {
		return Object(JSON.parse(body));
	} catch {
		return {};
	}
};

const passOf = ({ body }: LessonResultFields) => {
	const pass = zPass.safeParse(json(body));
	return pass.success ? pass.data : {};
};

const secondsOf = ({ body }: LessonResultFields) => {
	const time = zTime.safeParse(json(body));
	return (time.success && time.data.seconds) || 0;
};

const isPass = ({ kind }: LessonResultFields) => kind === 'pass';
const cleanCount = (passes: LessonResultFields[]) => passes.filter((p) => passOf(p).clean).length;
const spent = (results: LessonResultFields[]) =>
	durationText(results.filter((r) => !isPass(r)).reduce((sum, r) => sum + secondsOf(r), 0));

const passesText = (results: LessonResultFields[]) => {
	const passes = results.filter(isPass);
	return `${counted(passes.length, 'pass', 'passes')}, ${cleanCount(passes)} clean`;
};

const passLine = (result: LessonResultFields, timeZone?: string) => {
	const { tempo, clickOn, share, clean, offMs, missedBars, covered } = passOf(result);
	return [
		'   ',
		startText(result.at, timeZone),
		`♩${tempo ?? '?'}`,
		clickOn === undefined ? 'click ?' : `click ${clickOn ? 'on' : 'off'}`,
		...(covered === undefined ? [] : [counted(covered, 'beat covered', 'beats covered')]),
		share === undefined ? '?%' : `${Math.round(share * 100)}%`,
		clean ? 'clean' : 'not clean',
		...(offMs == null ? [] : [`${Math.round(offMs)} ms from the click`]),
		...(missedBars?.length ? [`missed bars ${missedBars.join(', ')}`] : []),
		result.device,
	].join('  ');
};

const targetLines = (targetId: string, results: LessonResultFields[], data: ResultsData) => {
	const name = data.names[results[0].lessonId]?.targets[targetId];
	const passes = results.filter(isPass);
	const head = [
		' ',
		targetId,
		...(name ? [name] : []),
		...(passes.length ? [passesText(results)] : []),
	];
	return [
		[...head, `${spent(results)} spent`].join('  '),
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

/** Every pass and the time spent, lesson by lesson and section by section, oldest first. */
export const resultsReport = (data: ResultsData) => {
	const { email, results } = data;
	const title = `Lesson results for ${email}: ${passesText(results)}, ${spent(results)} spent`;
	const lessons = [...groupBy(results, (result) => result.lessonId)];
	return [title, ...lessons.flatMap(([id, its]) => lessonLines(id, its, data))].join('\n');
};
