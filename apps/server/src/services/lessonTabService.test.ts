import { expect } from 'chai';
import { Types } from 'mongoose';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { LessonTab } from '../models/LessonTab';
import { fetchTab, MAX_FEED, storeTab } from './lessonTabService';

const USER = String(new Types.ObjectId());
const feed = (generatedAt: string, extra: object = {}) =>
	JSON.stringify({
		format: 1,
		generatedAt,
		days: [{ day: '2026-12-11', seconds: 2154 }],
		...extra,
	});
const refusal = (work: Promise<object>) =>
	work.then(
		() => 0,
		(error: { httpStatus: number }) => error.httpStatus,
	);

describe('lessonTabService', () => {
	setupDBConnectionForTesting();
	before(() => LessonTab.init());

	it('keeps the feed as written and hands it back', async () => {
		await storeTab(
			USER,
			feed('2026-12-12T19:30:00Z', { goals: [{ id: 'jam', name: 'Hang in a jam' }] }),
		);
		const { tab } = await fetchTab(USER);
		expect(tab).to.deep.equal({
			format: 1,
			generatedAt: '2026-12-12T19:30:00Z',
			days: [{ day: '2026-12-11', seconds: 2154 }],
			goals: [{ id: 'jam', name: 'Hang in a jam' }],
		});
	});

	it('takes the place of the feed before', async () => {
		await storeTab(USER, feed('2026-12-12T19:30:00Z'));
		await storeTab(USER, feed('2026-12-12T19:45:00Z'));
		expect((await fetchTab(USER)).tab).to.include({ generatedAt: '2026-12-12T19:45:00Z' });
		expect(await LessonTab.countDocuments({ userId: USER })).to.equal(1);
	});

	it('refuses a feed that is not JSON, has no format or is too long', async () => {
		expect(await refusal(storeTab(USER, 'days:'))).to.equal(400);
		expect(
			await refusal(storeTab(USER, JSON.stringify({ generatedAt: '2026-12-12T19:30:00Z' }))),
		).to.equal(400);
		expect(
			await refusal(
				storeTab(USER, feed('2026-12-12T19:30:00Z', { pad: 'x'.repeat(MAX_FEED) })),
			),
		).to.equal(413);
	});

	it('answers 404 to an account with no feed', async () => {
		expect(await refusal(fetchTab(String(new Types.ObjectId())))).to.equal(404);
	});
});
