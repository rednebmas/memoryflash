import { readFileSync } from 'fs';
import mongoose from 'mongoose';
import { parseArgs } from 'util';
import { Err } from '../../middleware';
import { LessonTab } from '../../models/LessonTab';
import { fetchTab, storeTab } from '../../services/lessonTabService';
import { run, userIdFor } from '../prodScript';

const USAGE = 'Usage: lesson-tab.sh <email> <feed.json> | <email> --show';

const upload = async (userId: string, email: string, file: string) => {
	const { generatedAt } = await storeTab(userId, readFileSync(file, 'utf8'));
	return `Lessons tab for ${email}: stored, generated ${generatedAt.toISOString()}`;
};

const show = async (userId: string) => JSON.stringify((await fetchTab(userId)).tab, null, 2);

const main = async () => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { show: { type: 'boolean' } },
	});
	const [email, file] = positionals;
	if (!email || (!values.show && !file)) throw new Error(USAGE);
	await mongoose.connect(process.env.MONGO_URI!);
	await LessonTab.init();
	const userId = await userIdFor(email);
	try {
		console.log(values.show ? await show(userId) : await upload(userId, email, file));
	} catch (error) {
		throw error instanceof Err ? new Error(error.msg) : error;
	} finally {
		await mongoose.disconnect();
	}
};

run(main);
