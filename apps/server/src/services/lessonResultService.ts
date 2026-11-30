import { LessonResult, LessonResultDoc, LessonResultFields } from '../models/LessonResult';
import { nullOnDuplicateKey } from '../utils/duplicateKey';

const DEFAULT_PAGE = 500;

export type ResultPage = { after?: string; limit?: number };
type Stored = Pick<LessonResultDoc, 'resultId' | keyof Omit<LessonResultFields, 'id'>>;

export const resultOf = ({ resultId, kind, lessonId, targetId, at, device, body }: Stored) => ({
	id: resultId,
	kind,
	lessonId,
	targetId,
	at,
	device,
	body,
});

/** Stores the results it has not seen. One already stored is left exactly as it was first uploaded. */
export const storeResults = async (userId: string, results: LessonResultFields[]) => {
	const writes = results.map(({ id, ...fields }) => ({
		updateOne: {
			filter: { userId, resultId: id },
			update: { $setOnInsert: fields },
			upsert: true,
		},
	}));
	await LessonResult.bulkWrite(writes, { ordered: false }).catch(nullOnDuplicateKey);
	return { ids: [...new Set(results.map(({ id }) => id))] };
};

/** A user's results from every device, in the order they were stored, after the cursor of an earlier page. */
export const listResults = async (userId: string, { after, limit }: ResultPage = {}) => {
	const found = await LessonResult.find({ userId, ...(after ? { _id: { $gt: after } } : {}) })
		.sort({ _id: 1 })
		.limit(limit ?? DEFAULT_PAGE)
		.lean();
	const last = found[found.length - 1];
	return { results: found.map(resultOf), cursor: last ? String(last._id) : (after ?? '') };
};
