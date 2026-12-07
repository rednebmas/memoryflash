import { Err } from '../middleware';
import { Lesson, LessonFields } from '../models/Lesson';
import { LessonBundle } from './lessonBundle';

type Stored = LessonFields & { createdAt: Date; updatedAt: Date };

const metaOf = ({ lessonId, date, title, minutes, pages, hash, createdAt, updatedAt }: Stored) => ({
	id: lessonId,
	date,
	title,
	minutes,
	pages,
	hash,
	createdAt,
	updatedAt,
});

/** Stores a bundle under its lesson id, replacing an older one. A bundle that is already stored is left alone. */
export const storeLesson = async (userId: string, bundle: LessonBundle) => {
	const lesson = { userId, lessonId: bundle.lessonId };
	const stored = await Lesson.findOne(lesson).select('hash').lean();
	if (stored?.hash === bundle.hash) return { changed: false };
	await Lesson.findOneAndUpdate(lesson, { $set: bundle }, { upsert: true });
	return { changed: true };
};

export const listLessons = async (userId: string) => {
	const lessons = await Lesson.find({ userId })
		.sort({ date: 1, lessonId: 1 })
		.select('-files')
		.lean();
	return { lessons: lessons.map(metaOf) };
};

export const fetchLesson = async (userId: string, lessonId: string) => {
	const lesson = await Lesson.findOne({ userId, lessonId });
	if (!lesson) throw new Err('lesson not found', 404);
	const files = lesson.files.map(({ path, data }) => ({ path, data: data.toString('base64') }));
	return { ...metaOf(lesson), files };
};

export const removeLesson = async (userId: string, lessonId: string) => {
	const { deletedCount } = await Lesson.deleteOne({ userId, lessonId });
	return { removed: deletedCount === 1 };
};
