import mongoose from 'mongoose';
import { parseArgs } from 'util';
import { Err } from '../../middleware';
import { Lesson } from '../../models/Lesson';
import { bundleFrom } from '../../services/lessonBundle';
import { listLessons, removeLesson, storeLesson } from '../../services/lessonService';
import { run, userIdFor } from '../prodScript';
import { counted, refusalLine, storedLine, uploadLine } from './bundleLines';
import { bundleFolders, readBundle } from './readBundle';

const USAGE =
	'Usage: lesson-bundles.sh <email> <bundle folder>… | <email> --list | <email> --remove <lesson id>';

const STATES = ['uploaded', 'unchanged', 'refused'] as const;

type Outcome = { text: string; failed?: boolean };
type Sent = { line: string; state: (typeof STATES)[number] };

const upload = async (userId: string, folder: string): Promise<Sent> => {
	try {
		const bundle = bundleFrom(readBundle(folder));
		const { changed } = await storeLesson(userId, bundle);
		return { line: uploadLine(bundle, changed), state: changed ? 'uploaded' : 'unchanged' };
	} catch (error) {
		const problem = error instanceof Err ? error.msg : (error as Error).message;
		return { line: refusalLine(folder, problem), state: 'refused' };
	}
};

const tally = (sent: Sent[]) =>
	STATES.map((state) => `${sent.filter((one) => one.state === state).length} ${state}`).join(
		', ',
	);

const uploadAll = async (userId: string, email: string, folders: string[]): Promise<Outcome> => {
	const bundles = bundleFolders(folders);
	if (bundles.length === 0)
		return { text: 'No bundle folder (one with lesson.json) was found.', failed: true };
	const sent: Sent[] = [];
	for (const folder of bundles) sent.push(await upload(userId, folder));
	const title = `Lessons for ${email}: ${counted(sent.length, 'bundle')}, ${tally(sent)}`;
	const failed = sent.some(({ state }) => state === 'refused');
	return { text: [title, ...sent.map(({ line }) => line)].join('\n'), failed };
};

const listStored = async (userId: string, email: string): Promise<Outcome> => {
	const { lessons } = await listLessons(userId);
	const title = `Lessons stored for ${email}: ${lessons.length}`;
	return { text: [title, ...lessons.map(storedLine)].join('\n') };
};

const remove = async (userId: string, email: string, lessonId: string): Promise<Outcome> => {
	const { removed } = await removeLesson(userId, lessonId);
	return removed
		? { text: `Removed lesson ${lessonId} from ${email}` }
		: { text: `${email} has no stored lesson ${lessonId}`, failed: true };
};

const main = async () => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { list: { type: 'boolean' }, remove: { type: 'string' } },
	});
	const [email, ...folders] = positionals;
	if (!email || (!values.list && !values.remove && folders.length === 0)) throw new Error(USAGE);
	await mongoose.connect(process.env.MONGO_URI!);
	await Lesson.init();
	const userId = await userIdFor(email);
	const outcome = values.list
		? await listStored(userId, email)
		: values.remove
			? await remove(userId, email, values.remove)
			: await uploadAll(userId, email, folders);
	await mongoose.disconnect();
	console.log(outcome.text);
	if (outcome.failed) process.exit(1);
};

run(main);
