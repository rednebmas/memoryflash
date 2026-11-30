import { LessonFile } from '../models/Lesson';
import { LessonResultFields } from '../models/LessonResult';

export const SCRIPT = 'verifiers/land-on-beat-one.js';

export const file = (path: string, content: string | object): LessonFile => ({
	path,
	data: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)),
});

export const lessonJson = (changes: object = {}) => ({
	version: 1,
	id: '2026-11-29',
	date: '2026-11-29',
	title: 'Slip note on I, IV, V',
	minutes: 20,
	pdf: 'lesson.pdf',
	pages: [
		{ width: 612, height: 792 },
		{ width: 612, height: 792 },
	],
	sections: [
		{ id: 'score-1', name: 'Key of C', verifier: { id: 'written-notes', script: null } },
		{ id: 'step-2', name: 'Improvise', verifier: { id: 'land-on-beat-one', script: SCRIPT } },
	],
	timers: [{ id: 'free-play', name: 'Free play' }],
	...changes,
});

/** A whole bundle's files, with lesson.json changed as asked. */
export const lessonFiles = (changes: object = {}): LessonFile[] => [
	file(SCRIPT, 'function verify(take) { return { green: [], share: 0, bars: [] }; }'),
	file('lesson.pdf', '%PDF-1.4 a lesson'),
	file('lesson.json', lessonJson(changes)),
];

export const passResult = (
	id: string,
	changes: Partial<LessonResultFields> = {},
): LessonResultFields => ({
	id,
	kind: 'pass',
	lessonId: '2026-11-29',
	targetId: 'score-1',
	at: new Date('2026-11-30T06:05:00.000Z'),
	device: "Sam's iPad",
	body: '{"tempo":60,"clickOn":true,"share":1,"clean":true,"offMs":18,"missedBars":[]}',
	...changes,
});
