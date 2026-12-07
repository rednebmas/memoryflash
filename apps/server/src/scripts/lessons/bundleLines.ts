import { basename } from 'path';
import { LessonBundle } from '../../services/lessonBundle';

type StoredLesson = {
	id: string;
	title: string;
	pages: number;
	hash: string;
	createdAt: Date;
	updatedAt: Date;
};

export const counted = (count: number, noun: string, plural = `${noun}s`) =>
	`${count} ${count === 1 ? noun : plural}`;

const row = (...cells: string[]) => [' ', ...cells].join('  ');

const kilobytes = ({ files }: LessonBundle) =>
	`${Math.ceil(files.reduce((sum, { data }) => sum + data.length, 0) / 1000)} KB`;

export const uploadLine = (bundle: LessonBundle, changed: boolean) =>
	row(
		bundle.lessonId,
		bundle.title,
		changed ? 'uploaded' : 'unchanged',
		counted(bundle.files.length, 'file'),
		kilobytes(bundle),
	);

export const refusalLine = (folder: string, problem: string) =>
	row(basename(folder), `refused: ${problem}`);

export const storedLine = ({ id, title, pages, hash, createdAt, updatedAt }: StoredLesson) =>
	row(
		id,
		title,
		counted(pages, 'page'),
		hash.slice(0, 8),
		`added ${createdAt.toISOString()}`,
		`updated ${updatedAt.toISOString()}`,
	);
