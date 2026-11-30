import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { LessonFile } from '../../models/Lesson';
import { LESSON_JSON, pdfNamedIn } from '../../services/lessonBundle';

const VERIFIERS = 'verifiers';

const isBundle = (folder: string) => existsSync(join(folder, LESSON_JSON));

const foldersIn = (folder: string) =>
	existsSync(folder) && statSync(folder).isDirectory()
		? readdirSync(folder, { withFileTypes: true })
				.filter((entry) => entry.isDirectory())
				.map((entry) => join(folder, entry.name))
				.sort()
		: [];

/** The bundles named: a folder holding lesson.json is one, and any other folder gives the bundles directly inside it. */
export const bundleFolders = (folders: string[]) =>
	folders.flatMap((folder) => (isBundle(folder) ? [folder] : foldersIn(folder).filter(isBundle)));

const filesUnder = (root: string, folder: string): string[] => {
	const dir = join(root, folder);
	if (!existsSync(dir)) return [];
	const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
		a.name < b.name ? -1 : 1,
	);
	return entries.flatMap((entry) => {
		const path = `${folder}/${entry.name}`;
		return entry.isDirectory() ? filesUnder(root, path) : [path];
	});
};

/** What a bundle folder sends: lesson.json, the PDF it names and its verifier scripts, and nothing else in it. */
export const readBundle = (folder: string): LessonFile[] => {
	const json = readFileSync(join(folder, LESSON_JSON));
	const pdf = pdfNamedIn(json);
	const pdfs = pdf && existsSync(join(folder, pdf)) ? [pdf] : [];
	const others = [...pdfs, ...filesUnder(folder, VERIFIERS)];
	return [
		{ path: LESSON_JSON, data: json },
		...others.map((path) => ({ path, data: readFileSync(join(folder, path)) })),
	];
};
