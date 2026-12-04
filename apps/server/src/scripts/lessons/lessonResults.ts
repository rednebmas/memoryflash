import mongoose from 'mongoose';
import { parseArgs } from 'util';
import { Lesson } from '../../models/Lesson';
import { LessonResult } from '../../models/LessonResult';
import { resultOf } from '../../services/lessonResultService';
import { READ_ONLY, run, sinceDate, userIdFor } from '../prodScript';
import { LessonNames, resultsReport } from './resultsReport';
import { targetNames } from './targetNames';

const USAGE = 'Usage: lesson-results.sh <email> [--since YYYY-MM-DD] [--json]';

const resultsSince = async (userId: string, since?: Date) => {
	const stored = await LessonResult.find({ userId, ...(since ? { at: { $gte: since } } : {}) })
		.sort({ at: 1, _id: 1 })
		.lean();
	return stored.map(resultOf);
};

const namesOf = async (userId: string, lessonIds: string[]) => {
	const lessons = await Lesson.find({ userId, lessonId: { $in: lessonIds } });
	const named = lessons.map(({ lessonId, title, files }): [string, LessonNames] => [
		lessonId,
		{ title, targets: targetNames(files) },
	]);
	return Object.fromEntries(named);
};

const main = async () => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { since: { type: 'string' }, json: { type: 'boolean' } },
	});
	const [email] = positionals;
	if (!email) throw new Error(USAGE);
	await mongoose.connect(process.env.MONGO_URI!, READ_ONLY);
	const userId = await userIdFor(email);
	const results = await resultsSince(userId, sinceDate(values.since, USAGE));
	const lessonIds = [...new Set(results.map(({ lessonId }) => lessonId))];
	const names = values.json ? {} : await namesOf(userId, lessonIds);
	await mongoose.disconnect();
	console.log(values.json ? JSON.stringify(results) : resultsReport({ email, results, names }));
};

run(main);
