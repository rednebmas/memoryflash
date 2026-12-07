import { expect } from 'chai';
import { Types } from 'mongoose';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { Err } from '../middleware';
import { Lesson } from '../models/Lesson';
import { bundleFrom } from './lessonBundle';
import { fetchLesson, listLessons, removeLesson, storeLesson } from './lessonService';
import { lessonFiles } from './testLesson';

const newUserId = () => new Types.ObjectId().toString();
const bundle = (changes: object = {}) => bundleFrom(lessonFiles(changes));
const dated = (date: string) => bundle({ id: date, date });

const failure = (promise: Promise<object>) =>
	promise.then(
		() => undefined,
		(error: Err) => error,
	);

describe('lessonService', () => {
	setupDBConnectionForTesting();
	before(() => Lesson.init());

	it('stores a bundle and lists it without its files', async () => {
		const userId = newUserId();
		expect(await storeLesson(userId, bundle())).to.deep.equal({ changed: true });
		const { lessons } = await listLessons(userId);
		expect(lessons).to.have.length(1);
		const { updatedAt, createdAt, ...listed } = lessons[0];
		expect(listed).to.deep.equal({
			id: '2026-11-29',
			date: '2026-11-29',
			title: 'Slip note on I, IV, V',
			minutes: 20,
			pages: 2,
			hash: bundle().hash,
		});
		expect(updatedAt).to.be.instanceOf(Date);
		expect(createdAt).to.be.instanceOf(Date);
	});

	it('keeps when a lesson was first added through a replacement', async () => {
		const userId = newUserId();
		await storeLesson(userId, bundle());
		const added = (await listLessons(userId)).lessons[0].createdAt;
		await storeLesson(userId, bundle({ title: 'Slip note, again' }));
		const [replaced] = (await listLessons(userId)).lessons;
		expect(replaced.title).to.equal('Slip note, again');
		expect(replaced.createdAt).to.deep.equal(added);
	});

	it('lists lessons oldest date first', async () => {
		const userId = newUserId();
		for (const date of ['2026-12-02', '2026-11-29', '2026-11-30'])
			await storeLesson(userId, dated(date));
		const { lessons } = await listLessons(userId);
		expect(lessons.map(({ id }) => id)).to.deep.equal([
			'2026-11-29',
			'2026-11-30',
			'2026-12-02',
		]);
	});

	it('fetches a lesson with every file exactly as it was uploaded', async () => {
		const userId = newUserId();
		await storeLesson(userId, bundle());
		const fetched = await fetchLesson(userId, '2026-11-29');
		const sent = bundle().files.map(({ path, data }) => ({
			path,
			data: data.toString('base64'),
		}));
		expect(fetched.files).to.deep.equal(sent);
		expect([fetched.id, fetched.pages, fetched.hash]).to.deep.equal([
			'2026-11-29',
			2,
			bundle().hash,
		]);
	});

	it('leaves an unchanged bundle alone and replaces a changed one', async () => {
		const userId = newUserId();
		await storeLesson(userId, bundle());
		const first = (await listLessons(userId)).lessons[0];
		expect(await storeLesson(userId, bundle())).to.deep.equal({ changed: false });
		expect((await listLessons(userId)).lessons[0].updatedAt).to.deep.equal(first.updatedAt);
		const renamed = bundle({ title: 'Slip note, again', pages: [{}] });
		expect(await storeLesson(userId, renamed)).to.deep.equal({ changed: true });
		const { lessons } = await listLessons(userId);
		expect(lessons.map(({ title, pages }) => [title, pages])).to.deep.equal([
			['Slip note, again', 1],
		]);
		expect((await fetchLesson(userId, '2026-11-29')).hash).to.equal(renamed.hash);
	});

	it('keeps each user’s lessons to themselves, even under the same id', async () => {
		const [sam, other] = [newUserId(), newUserId()];
		await storeLesson(sam, bundle());
		expect((await listLessons(other)).lessons).to.deep.equal([]);
		expect((await failure(fetchLesson(other, '2026-11-29')))?.httpStatus).to.equal(404);
		await storeLesson(other, bundle({ title: 'Someone else’s' }));
		expect((await fetchLesson(sam, '2026-11-29')).title).to.equal('Slip note on I, IV, V');
		expect(await Lesson.countDocuments({})).to.equal(2);
	});

	it('removes one stored lesson, and says when there was none', async () => {
		const userId = newUserId();
		await storeLesson(userId, dated('2026-11-29'));
		await storeLesson(userId, dated('2026-11-30'));
		expect(await removeLesson(userId, '2026-11-29')).to.deep.equal({ removed: true });
		expect(await removeLesson(userId, '2026-11-29')).to.deep.equal({ removed: false });
		expect((await listLessons(userId)).lessons.map(({ id }) => id)).to.deep.equal([
			'2026-11-30',
		]);
	});
});
