import { expect } from 'chai';
import { Types } from 'mongoose';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { LessonResult } from '../models/LessonResult';
import { listResults, storeResults } from './lessonResultService';
import { passResult } from './testLesson';

const newUserId = () => new Types.ObjectId().toString();

describe('lessonResultService', () => {
	setupDBConnectionForTesting();
	before(() => LessonResult.init());

	it('stores results and gives them back as they were sent, in the order stored', async () => {
		const userId = newUserId();
		const time = passResult('t-1', {
			kind: 'time',
			targetId: 'free-play',
			body: '{"seconds":612}',
		});
		expect(await storeResults(userId, [passResult('p-1'), time])).to.deep.equal({
			ids: ['p-1', 't-1'],
		});
		const { results, cursor } = await listResults(userId);
		expect(results).to.deep.equal([passResult('p-1'), time]);
		expect(cursor).to.match(/^[0-9a-f]{24}$/);
	});

	it('keeps the first upload of an id and still names it as stored', async () => {
		const userId = newUserId();
		await storeResults(userId, [passResult('p-1')]);
		const again = [
			passResult('p-1', { body: '{"tempo":200}' }),
			passResult('p-2'),
			passResult('p-2'),
		];
		expect(await storeResults(userId, again)).to.deep.equal({ ids: ['p-1', 'p-2'] });
		const { results } = await listResults(userId);
		expect(results).to.deep.equal([passResult('p-1'), passResult('p-2')]);
	});

	it('pages with a cursor, and hands the same cursor back when nothing is newer', async () => {
		const userId = newUserId();
		await storeResults(
			userId,
			['a', 'b', 'c'].map((id) => passResult(id)),
		);
		const first = await listResults(userId, { limit: 2 });
		expect(first.results.map(({ id }) => id)).to.deep.equal(['a', 'b']);
		const second = await listResults(userId, { after: first.cursor });
		expect(second.results.map(({ id }) => id)).to.deep.equal(['c']);
		expect(await listResults(userId, { after: second.cursor })).to.deep.equal({
			results: [],
			cursor: second.cursor,
		});
		await storeResults(userId, [passResult('d')]);
		const later = await listResults(userId, { after: second.cursor });
		expect(later.results.map(({ id }) => id)).to.deep.equal(['d']);
	});

	it('answers an empty cursor when a user has no results at all', async () => {
		expect(await listResults(newUserId())).to.deep.equal({ results: [], cursor: '' });
	});

	it('keeps each user’s results to themselves, even under the same id', async () => {
		const [sam, other] = [newUserId(), newUserId()];
		await storeResults(sam, [passResult('p-1')]);
		await storeResults(other, [passResult('p-1', { device: 'Another iPad' })]);
		expect((await listResults(sam)).results).to.deep.equal([passResult('p-1')]);
		expect((await listResults(other)).results.map(({ device }) => device)).to.deep.equal([
			'Another iPad',
		]);
	});
});
