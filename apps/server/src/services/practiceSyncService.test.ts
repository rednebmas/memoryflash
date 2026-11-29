import { expect } from 'chai';
import { randomBytes } from 'crypto';
import { Types } from 'mongoose';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { Err } from '../middleware';
import { PracticeSyncBatch } from '../models/PracticeSyncBatch';
import { PracticeSyncState } from '../models/PracticeSyncState';
import {
	enrollDevice,
	listBatches,
	MAX_PAGE_BYTES,
	MAX_PAYLOAD_CHARS,
	resetSync,
	uploadBatch,
} from './practiceSyncService';

const newUserId = () => new Types.ObjectId().toString();
const base64 = (bytes: number) => randomBytes(bytes).toString('base64');
const enroll = (userId: string, deviceId: string) =>
	enrollDevice(userId, { deviceId, deviceName: `${deviceId} name` });
const upload = (userId: string, device: number, payload = base64(16), generation = 1) =>
	uploadBatch(userId, { generation, device, payload });

const expectErr = async (promise: Promise<object>, status: number, msg?: string) => {
	const error = await promise.then(
		() => undefined,
		(e: Err) => e,
	);
	expect(error).to.be.instanceOf(Err);
	expect(error?.httpStatus).to.equal(status);
	if (msg) expect(error?.msg).to.equal(msg);
};

const twoDevices = async () => {
	const userId = newUserId();
	const a = await enroll(userId, 'device-a');
	const b = await enroll(userId, 'device-b');
	return { userId, a: a.device, b: b.device };
};

describe('practiceSyncService', () => {
	setupDBConnectionForTesting();
	before(() => Promise.all([PracticeSyncState.init(), PracticeSyncBatch.init()]));

	describe('enroll', () => {
		it('creates the state and numbers devices 1 then 2', async () => {
			const userId = newUserId();
			const first = await enroll(userId, 'device-a');
			expect(first).to.deep.equal({
				generation: 1,
				device: 1,
				head: 0,
				devices: [{ number: 1, name: 'device-a name' }],
			});
			const second = await enroll(userId, 'device-b');
			expect(second.device).to.equal(2);
			expect(second.devices.map((d) => d.number)).to.deep.equal([1, 2]);
		});

		it('returns the same number on re-enroll and updates the name', async () => {
			const { userId } = await twoDevices();
			const again = await enrollDevice(userId, {
				deviceId: 'device-a',
				deviceName: 'Renamed',
			});
			expect(again.device).to.equal(1);
			expect(again.devices).to.deep.equal([
				{ number: 1, name: 'Renamed' },
				{ number: 2, name: 'device-b name' },
			]);
		});

		it('never gives two racing devices the same number', async () => {
			const userId = newUserId();
			const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
			const results = await Promise.all(ids.map((id) => enroll(userId, id)));
			const numbers = results.map((r) => r.device).sort();
			expect(numbers).to.deep.equal([1, 2, 3, 4, 5, 6]);
		});

		it('reports the head of the current generation', async () => {
			const { userId, a } = await twoDevices();
			await upload(userId, a);
			await upload(userId, a);
			expect((await enroll(userId, 'device-a')).head).to.equal(2);
		});
	});

	describe('upload', () => {
		it('assigns 1, 2, 3', async () => {
			const { userId, a, b } = await twoDevices();
			expect(await upload(userId, a)).to.deep.equal({ seq: 1 });
			expect(await upload(userId, b)).to.deep.equal({ seq: 2 });
			expect(await upload(userId, a)).to.deep.equal({ seq: 3 });
		});

		it('leaves no gaps or duplicates under concurrent uploads', async () => {
			const { userId, a, b } = await twoDevices();
			await upload(userId, a);
			const results = await Promise.all([a, b, a, b, a].map((d) => upload(userId, d)));
			const seqs = results.map((r) => r.seq).sort();
			expect(seqs).to.deep.equal([2, 3, 4, 5, 6]);
			const stored = await PracticeSyncBatch.find({ userId }).sort({ seq: 1 });
			expect(stored.map((s) => s.seq)).to.deep.equal([1, 2, 3, 4, 5, 6]);
		});

		it('rejects a device that is not enrolled', async () => {
			const { userId } = await twoDevices();
			await expectErr(upload(userId, 3), 400);
		});

		it('rejects an oversized payload with 413', async () => {
			const { userId, a } = await twoDevices();
			await expectErr(upload(userId, a, 'A'.repeat(MAX_PAYLOAD_CHARS + 4)), 413);
		});

		it('rejects a payload that is not base64', async () => {
			const { userId, a } = await twoDevices();
			await expectErr(upload(userId, a, 'not base64!'), 400);
		});
	});

	describe('list', () => {
		it('returns the rest in order, nulling only the caller’s own payloads', async () => {
			const { userId, a, b } = await twoDevices();
			const payloads = [base64(10), base64(11), base64(12), base64(13)];
			await upload(userId, a, payloads[0]);
			await upload(userId, b, payloads[1]);
			await upload(userId, a, payloads[2]);
			await upload(userId, b, payloads[3]);
			const page = await listBatches(userId, { generation: 1, after: 1, device: a });
			expect(page).to.deep.equal({
				head: 4,
				batches: [
					{ seq: 2, device: b, payload: payloads[1] },
					{ seq: 3, device: a, payload: null },
					{ seq: 4, device: b, payload: payloads[3] },
				],
			});
		});

		it('returns an empty page at the head', async () => {
			const { userId, a } = await twoDevices();
			await upload(userId, a);
			const page = await listBatches(userId, { generation: 1, after: 1, device: a });
			expect(page).to.deep.equal({ head: 1, batches: [] });
		});

		it('pages by size, always returning at least one batch, up to the head', async () => {
			const { userId, a, b } = await twoDevices();
			const third = Math.floor(MAX_PAGE_BYTES / 3) + 3;
			const payloads = [
				base64(MAX_PAGE_BYTES + 300),
				base64(third),
				base64(third),
				base64(third),
			];
			for (const payload of payloads) await upload(userId, b, payload);
			const pages: number[][] = [];
			const received: (string | null)[] = [];
			let after = 0;
			let head = 4;
			while (after < head) {
				const page = await listBatches(userId, { generation: 1, after, device: a });
				pages.push(page.batches.map((batch) => batch.seq));
				received.push(...page.batches.map((batch) => batch.payload));
				after = page.batches[page.batches.length - 1].seq;
				head = page.head;
			}
			expect(pages).to.deep.equal([[1], [2, 3], [4]]);
			expect(received).to.deep.equal(payloads);
		});

		it('never shows another user’s batches', async () => {
			const mine = await twoDevices();
			const theirs = await twoDevices();
			await upload(theirs.userId, theirs.b);
			await upload(theirs.userId, theirs.b);
			const secret = base64(20);
			await upload(mine.userId, mine.b, secret);
			const page = await listBatches(mine.userId, {
				generation: 1,
				after: 0,
				device: mine.a,
			});
			expect(page).to.deep.equal({
				head: 1,
				batches: [{ seq: 1, device: mine.b, payload: secret }],
			});
		});
	});

	describe('generation', () => {
		it('answers 409 when the generation is not current or the user never enrolled', async () => {
			const { userId, a } = await twoDevices();
			const stale = { generation: 2, after: 0, device: a };
			await expectErr(listBatches(userId, stale), 409, 'generation changed');
			await expectErr(upload(userId, a, base64(4), 2), 409, 'generation changed');
			const stranger = newUserId();
			await expectErr(listBatches(stranger, { ...stale, generation: 1 }), 409);
			await expectErr(upload(stranger, 1), 409, 'generation changed');
		});

		it('reset bumps the generation and deletes the batches', async () => {
			const { userId, a, b } = await twoDevices();
			await upload(userId, a);
			await upload(userId, b);
			expect(await resetSync(userId)).to.deep.equal({ generation: 2 });
			expect(await PracticeSyncBatch.countDocuments({ userId })).to.equal(0);
			await expectErr(upload(userId, a), 409, 'generation changed');
			expect(await upload(userId, a, base64(4), 2)).to.deep.equal({ seq: 1 });
			const page = await listBatches(userId, { generation: 2, after: 0, device: b });
			expect(page.batches.map((batch) => batch.seq)).to.deep.equal([1]);
		});

		it('keeps device numbers across a reset and never reuses one', async () => {
			const { userId } = await twoDevices();
			await resetSync(userId);
			const old = await enroll(userId, 'device-b');
			expect(old).to.include({ generation: 2, device: 2, head: 0 });
			const fresh = await enroll(userId, 'device-c');
			expect(fresh.device).to.equal(3);
			expect(fresh.devices.map((d) => d.number)).to.deep.equal([1, 2, 3]);
		});

		it('reset before enrolling still leaves a state to enroll into', async () => {
			const userId = newUserId();
			const { generation } = await resetSync(userId);
			const enrolled = await enroll(userId, 'device-a');
			expect(enrolled).to.include({ generation, device: 1, head: 0 });
		});

		it('resets only the caller', async () => {
			const mine = await twoDevices();
			const theirs = await twoDevices();
			await upload(theirs.userId, theirs.a);
			await resetSync(mine.userId);
			const page = await listBatches(theirs.userId, {
				generation: 1,
				after: 0,
				device: theirs.b,
			});
			expect(page.head).to.equal(1);
		});
	});
});
