import { Types } from 'mongoose';
import { LessonInk, LessonInkFields } from '../models/LessonInk';
import { nullOnDuplicateKey } from '../utils/duplicateKey';
import { ResultPage } from './lessonResultService';

const DEFAULT_PAGE = 50;

const inkOf = ({ lessonId, page, drawing, changedAt, device }: LessonInkFields) => ({
	lessonId,
	page,
	drawing,
	changedAt,
	device,
});

const namesOf = (ink: LessonInkFields[]) => {
	const named = new Map(
		ink.map(({ lessonId, page, changedAt }) => [
			`${lessonId}|${page}|${changedAt.toISOString()}`,
			{ lessonId, page, changedAt },
		]),
	);
	return [...named.values()];
};

/** Keeps the newest ink of each page. A page stored with the same or a later `changedAt` is left as it is. */
export const storeInk = async (userId: string, ink: LessonInkFields[]) => {
	const writes = ink.map(({ lessonId, page, drawing, changedAt, device }) => ({
		updateOne: {
			filter: { userId, lessonId, page, changedAt: { $lt: changedAt } },
			update: { $set: { drawing, changedAt, device, seq: new Types.ObjectId() } },
			upsert: true,
		},
	}));
	await LessonInk.bulkWrite(writes, { ordered: false }).catch(nullOnDuplicateKey);
	return { ink: namesOf(ink) };
};

/** A user's pages of ink, in the order they last changed on the server, after the cursor of an earlier page. */
export const listInk = async (userId: string, { after, limit }: ResultPage = {}) => {
	const found = await LessonInk.find({ userId, ...(after ? { seq: { $gt: after } } : {}) })
		.sort({ seq: 1 })
		.limit(limit ?? DEFAULT_PAGE)
		.lean();
	const last = found[found.length - 1];
	return { ink: found.map(inkOf), cursor: last ? String(last.seq) : (after ?? '') };
};
