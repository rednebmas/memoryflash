import { z } from 'zod';
import { LessonFile } from '../../models/Lesson';
import { LESSON_JSON } from '../../services/lessonBundle';

const zNamed = z.array(z.object({ id: z.string(), name: z.string() })).default([]);
const zTargets = z.object({ sections: zNamed, timers: zNamed });

/** The name of each section and timer in a stored bundle, by id. Empty when its lesson.json cannot be read. */
export const targetNames = (files: LessonFile[]): Record<string, string> => {
	try {
		const json = files.find(({ path }) => path === LESSON_JSON)?.data.toString('utf8') ?? '';
		const { sections, timers } = zTargets.parse(JSON.parse(json));
		return Object.fromEntries([...sections, ...timers].map(({ id, name }) => [id, name]));
	} catch {
		return {};
	}
};
