import { expect } from 'chai';
import { Types } from 'mongoose';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { LessonInk, LessonInkFields } from '../models/LessonInk';
import { listInk, storeInk } from './lessonInkService';

const newUserId = () => new Types.ObjectId().toString();

const ink = (page: number, changes: Partial<LessonInkFields> = {}): LessonInkFields => ({
	lessonId: '2026-11-29',
	page,
	drawing: 'd3Jk',
	changedAt: new Date('2026-11-30T06:05:00.000Z'),
	device: "Sam's iPad",
	...changes,
});

const nameOf = ({ lessonId, page, changedAt }: LessonInkFields) => ({ lessonId, page, changedAt });
const later = (minutes: number) =>
	new Date(Date.parse('2026-11-30T06:05:00.000Z') + minutes * 60000);

describe('lessonInkService', () => {
	setupDBConnectionForTesting();
	before(() => LessonInk.init());

	it('stores pages of ink and gives them back as they were sent', async () => {
		const userId = newUserId();
		const sent = [ink(1), ink(2, { drawing: '' })];
		expect(await storeInk(userId, [...sent, ink(1)])).to.deep.equal({ ink: sent.map(nameOf) });
		const { ink: listed, cursor } = await listInk(userId);
		expect(listed).to.deep.equal(sent);
		expect(cursor).to.match(/^[0-9a-f]{24}$/);
	});

	it('keeps a newer page when an older one arrives, and still names the older as taken', async () => {
		const userId = newUserId();
		await storeInk(userId, [ink(1, { changedAt: later(5), drawing: 'new' })]);
		const older = ink(1, { drawing: 'old' });
		expect(await storeInk(userId, [older])).to.deep.equal({ ink: [nameOf(older)] });
		await storeInk(userId, [ink(1, { changedAt: later(5), drawing: 'same age' })]);
		expect((await listInk(userId)).ink.map(({ drawing }) => drawing)).to.deep.equal(['new']);
	});

	it('replaces a page with newer ink and moves it after a cursor taken before', async () => {
		const userId = newUserId();
		await storeInk(userId, [ink(1), ink(2)]);
		const { cursor } = await listInk(userId);
		const newer = ink(1, { drawing: 'newer', changedAt: later(1), device: "Sam's iPhone" });
		await storeInk(userId, [newer]);
		expect((await listInk(userId, { after: cursor })).ink).to.deep.equal([newer]);
		expect((await listInk(userId)).ink).to.deep.equal([ink(2), newer]);
	});

	it('pages with a cursor, and hands the same cursor back when nothing is newer', async () => {
		const userId = newUserId();
		await storeInk(userId, [ink(1), ink(2), ink(3)]);
		const first = await listInk(userId, { limit: 2 });
		expect(first.ink.map(({ page }) => page)).to.deep.equal([1, 2]);
		const second = await listInk(userId, { after: first.cursor });
		expect(second.ink.map(({ page }) => page)).to.deep.equal([3]);
		expect(await listInk(userId, { after: second.cursor })).to.deep.equal({
			ink: [],
			cursor: second.cursor,
		});
		expect(await listInk(newUserId())).to.deep.equal({ ink: [], cursor: '' });
	});

	it('keeps each user’s ink to themselves, even on the same page', async () => {
		const [sam, other] = [newUserId(), newUserId()];
		await storeInk(sam, [ink(1)]);
		await storeInk(other, [ink(1, { device: 'Another iPad' })]);
		expect((await listInk(sam)).ink).to.deep.equal([ink(1)]);
		expect((await listInk(other)).ink).to.deep.equal([ink(1, { device: 'Another iPad' })]);
	});

	it('stores the newer entries of a request whose others are refused', async () => {
		const userId = newUserId();
		await storeInk(userId, [ink(1, { changedAt: later(5), drawing: 'kept' })]);
		const mixed = [ink(1, { drawing: 'refused' }), ink(2, { drawing: 'taken' })];
		expect(await storeInk(userId, mixed)).to.deep.equal({ ink: mixed.map(nameOf) });
		const { ink: listed } = await listInk(userId);
		expect(listed.map(({ page, drawing }) => [page, drawing])).to.deep.equal([
			[1, 'kept'],
			[2, 'taken'],
		]);
	});
});
