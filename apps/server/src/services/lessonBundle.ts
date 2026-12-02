import { createHash } from 'crypto';
import { z } from 'zod';
import { Err } from '../middleware';
import { LessonFields, LessonFile } from '../models/Lesson';
import { zId } from '../utils/zodTypes';

export const LESSON_JSON = 'lesson.json';
export const MAX_BUNDLE_BYTES = 12_000_000;
export const zLessonDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const zPath = z.string().regex(/^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/);

const zLessonJson = z.object({
	version: z.literal(1),
	id: zId,
	date: zLessonDate,
	title: z.string().min(1),
	minutes: z.number().default(0),
	pdf: zPath,
	pages: z.array(z.object({})).min(1),
	sections: z
		.array(
			z.object({
				verifier: z.object({ script: zPath.nullish() }),
				voicings: z.array(z.object({ pdf: zPath.optional() })).default([]),
			}),
		)
		.default([]),
});

export type LessonBundle = LessonFields & { files: LessonFile[] };
type LessonJson = z.infer<typeof zLessonJson>;

const refuse = (problem: string, status = 400): never => {
	throw new Err(problem, status);
};

const parsed = (text: string): object => {
	try {
		return Object(JSON.parse(text));
	} catch {
		return refuse(`${LESSON_JSON} is not JSON`);
	}
};

const lessonJson = (files: LessonFile[]): LessonJson => {
	const file =
		files.find(({ path }) => path === LESSON_JSON) ?? refuse(`${LESSON_JSON} is missing`);
	const result = zLessonJson.safeParse(parsed(file.data.toString('utf8')));
	if (result.success) return result.data;
	const [issue] = result.error.issues;
	return refuse(`${LESSON_JSON}: ${issue.path.join('.') || 'the file'} ${issue.message}`);
};

/** The lesson's PDF, then the PDF of each other voicing its sections offer. */
const pdfsOf = ({ pdf, sections }: Pick<LessonJson, 'pdf' | 'sections'>) => [
	...new Set([
		pdf,
		...sections.flatMap(({ voicings }) => voicings.flatMap((voicing) => voicing.pdf ?? [])),
	]),
];

const namedFiles = (json: LessonJson) => [
	...pdfsOf(json),
	...json.sections.flatMap(({ verifier }) => (verifier.script ? [verifier.script] : [])),
];

/** The PDFs a bundle's lesson.json names, if it can be read that far. */
export const pdfsNamedIn = (data: Buffer) => {
	try {
		const json = JSON.parse(data.toString('utf8'));
		return pdfsOf(zLessonJson.pick({ pdf: true, sections: true }).parse(json));
	} catch {
		return [];
	}
};

export const hashFiles = (files: LessonFile[]) => {
	const hash = createHash('sha256');
	for (const { path, data } of files) hash.update(`${path}\0${data.length}\0`).update(data);
	return hash.digest('hex');
};

/** Checks a bundle's files against its lesson.json and names what the server stores about it. */
export const bundleFrom = (unsorted: LessonFile[]): LessonBundle => {
	const files = [...unsorted].sort((a, b) => (a.path < b.path ? -1 : 1));
	const json = lessonJson(files);
	const paths = files.map(({ path }) => path);
	const unsafe = paths.find((path) => !zPath.safeParse(path).success);
	if (unsafe !== undefined) refuse(`${unsafe} is not a path a bundle may hold`);
	const missing = namedFiles(json).find((path) => !paths.includes(path));
	if (missing) refuse(`${LESSON_JSON} names ${missing}, which is not in the bundle`);
	const bytes = files.reduce((sum, { data }) => sum + data.length, 0);
	if (bytes > MAX_BUNDLE_BYTES) refuse('the bundle is over 12 MB', 413);
	const { id: lessonId, date, title, minutes, pages } = json;
	return { lessonId, date, title, minutes, pages: pages.length, hash: hashFiles(files), files };
};
