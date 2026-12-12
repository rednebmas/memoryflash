import { z } from 'zod';
import { Err } from '../middleware';
import { LessonTab } from '../models/LessonTab';
import { zInstant } from '../utils/zodTypes';

export const MAX_FEED = 200_000;

const zFeed = z.object({ format: z.number().int().min(1), generatedAt: zInstant }).passthrough();

const feedOf = (text: string) => {
	if (text.length > MAX_FEED) throw new Err('the feed is too long', 413);
	try {
		return zFeed.parse(JSON.parse(text));
	} catch {
		throw new Err('the feed is not a JSON object with a format and generatedAt', 400);
	}
};

/** Keeps the coach's feed for the Lessons tab as written, in place of the one before. */
export const storeTab = async (userId: string, text: string) => {
	const { generatedAt } = feedOf(text);
	await LessonTab.findOneAndUpdate(
		{ userId },
		{ $set: { feed: text, generatedAt } },
		{ upsert: true },
	);
	return { generatedAt };
};

export const fetchTab = async (userId: string) => {
	const stored = await LessonTab.findOne({ userId }).lean();
	if (!stored) throw new Err('no lessons tab feed', 404);
	return { tab: z.object({}).passthrough().parse(JSON.parse(stored.feed)) };
};
