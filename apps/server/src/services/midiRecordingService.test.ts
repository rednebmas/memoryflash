import { expect } from 'chai';
import { Types } from 'mongoose';
import { deflateRawSync, deflateSync } from 'zlib';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { Err } from '../middleware';
import { MidiRecording } from '../models/MidiRecording';
import {
	fetchRecording,
	inflateLog,
	listRecordings,
	MAX_LOG_CHARS,
	RecordingUpload,
	uploadRecording,
} from './midiRecordingService';

const LOG = '{"host":1000,"marker":"sessionStarted","wall":"2026-11-29T20:00:00.000Z"}\n';
const newUserId = () => new Types.ObjectId().toString();
const packed = (text: string) => deflateRawSync(Buffer.from(text)).toString('base64');

const session = (sessionId: string, startedAt: string, log = LOG): RecordingUpload => ({
	sessionId,
	deviceName: "Sam's iPad",
	startedAt: new Date(startedAt),
	endedAt: new Date(new Date(startedAt).getTime() + 600_000),
	eventCount: 12,
	log: packed(log),
});

const expectErr = async (promise: Promise<object>, status: number) => {
	const error = await promise.then(
		() => undefined,
		(e: Err) => e,
	);
	expect(error).to.be.instanceOf(Err);
	expect(error?.httpStatus).to.equal(status);
};

describe('midiRecordingService', () => {
	setupDBConnectionForTesting();
	before(() => MidiRecording.init());

	it('stores a recording compressed and returns its session id', async () => {
		const userId = newUserId();
		const upload = session('AAAA-1', '2026-11-29T20:00:00.000Z');
		expect(await uploadRecording(userId, upload)).to.deep.equal({ sessionId: 'AAAA-1' });
		const stored = await MidiRecording.findOne({ userId }).orFail();
		expect(stored.bytes).to.equal(LOG.length);
		expect(inflateLog(stored.log).toString()).to.equal(LOG);
	});

	it('lists a user’s recordings oldest first, without the logs, filtered by time', async () => {
		const userId = newUserId();
		await uploadRecording(userId, session('late', '2026-11-29T22:00:00.000Z'));
		await uploadRecording(userId, session('early', '2026-11-28T20:00:00.000Z'));
		const all = await listRecordings(userId);
		expect(all.recordings.map((r) => r.sessionId)).to.deep.equal(['early', 'late']);
		expect(all.recordings[0]).to.deep.equal({
			sessionId: 'early',
			deviceName: "Sam's iPad",
			startedAt: new Date('2026-11-28T20:00:00.000Z'),
			endedAt: new Date('2026-11-28T20:10:00.000Z'),
			eventCount: 12,
			bytes: LOG.length,
		});
		const since = await listRecordings(userId, { since: new Date('2026-11-29T00:00:00Z') });
		expect(since.recordings.map((r) => r.sessionId)).to.deep.equal(['late']);
		const first = await listRecordings(userId, { limit: 1 });
		expect(first.recordings.map((r) => r.sessionId)).to.deep.equal(['early']);
	});

	it('fetches one recording with the log exactly as it was uploaded', async () => {
		const userId = newUserId();
		const upload = session('AAAA-1', '2026-11-29T20:00:00.000Z');
		await uploadRecording(userId, upload);
		const fetched = await fetchRecording(userId, 'AAAA-1');
		expect(fetched.log).to.equal(upload.log);
		expect(fetched.eventCount).to.equal(12);
	});

	it('accepts a repeat upload of the same session without storing it twice', async () => {
		const userId = newUserId();
		const upload = session('AAAA-1', '2026-11-29T20:00:00.000Z');
		await uploadRecording(userId, upload);
		const repeat = { ...upload, log: packed('a different log\n'), eventCount: 99 };
		expect(await uploadRecording(userId, repeat)).to.deep.equal({ sessionId: 'AAAA-1' });
		expect(await MidiRecording.countDocuments({ userId })).to.equal(1);
		expect((await fetchRecording(userId, 'AAAA-1')).log).to.equal(upload.log);
	});

	it('keeps each user’s recordings to themselves, even under the same session id', async () => {
		const [sam, other] = [newUserId(), newUserId()];
		await uploadRecording(sam, session('AAAA-1', '2026-11-29T20:00:00.000Z'));
		expect((await listRecordings(other)).recordings).to.deep.equal([]);
		await expectErr(fetchRecording(other, 'AAAA-1'), 404);
		await uploadRecording(other, session('AAAA-1', '2026-11-30T20:00:00.000Z'));
		expect((await listRecordings(sam)).recordings).to.have.length(1);
		expect((await listRecordings(other)).recordings).to.have.length(1);
	});

	it('rejects a log that is not base64 raw DEFLATE, or is too large', async () => {
		const userId = newUserId();
		const upload = session('AAAA-1', '2026-11-29T20:00:00.000Z');
		const zlibWrapped = deflateSync(Buffer.from(LOG)).toString('base64');
		await expectErr(uploadRecording(userId, { ...upload, log: 'not base64!' }), 400);
		await expectErr(uploadRecording(userId, { ...upload, log: zlibWrapped }), 400);
		const oversized = 'A'.repeat(MAX_LOG_CHARS + 4);
		await expectErr(uploadRecording(userId, { ...upload, log: oversized }), 413);
		expect(await MidiRecording.countDocuments({ userId })).to.equal(0);
	});
});
