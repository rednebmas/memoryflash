import { expect } from 'chai';
import { existsSync, mkdtempSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs';
import { Types } from 'mongoose';
import { tmpdir } from 'os';
import { join } from 'path';
import { deflateRawSync } from 'zlib';
import { setupDBConnectionForTesting } from '../../config/test-setup';
import { uploadRecording } from '../../services/midiRecordingService';
import { downloadRecordings } from './downloadRecordings';
import { recordingListing } from './recordingListing';
import { marker, SESSION_LOG } from './testSession';

const SESSION = '5B0C1A2E-0000-4000-8000-000000000001';
const STEM = '20261129T200000Z-5b0c1a2e';

const upload = (userId: string, sessionId: string, startedAt: string, log: string) =>
	uploadRecording(userId, {
		sessionId,
		deviceName: "Sam's iPad",
		startedAt: new Date(startedAt),
		endedAt: new Date(new Date(startedAt).getTime() + 630_000),
		eventCount: 4,
		log: deflateRawSync(Buffer.from(log)).toString('base64'),
	});

describe('downloadRecordings', () => {
	setupDBConnectionForTesting();
	let userId: string;
	let dir: string;

	beforeEach(async () => {
		userId = new Types.ObjectId().toString();
		dir = mkdtempSync(join(tmpdir(), 'midi-recordings-'));
		await upload(userId, SESSION, '2026-11-29T20:00:00.000Z', SESSION_LOG);
	});

	it('saves each session’s log and a MIDI file beside it', async () => {
		const [session] = await downloadRecordings(userId, dir);
		expect(readdirSync(dir).sort()).to.deep.equal([`${STEM}.jsonl`, `${STEM}.mid`]);
		expect(readFileSync(join(dir, `${STEM}.jsonl`), 'utf8')).to.equal(SESSION_LOG);
		expect(readFileSync(join(dir, `${STEM}.mid`)).toString('ascii', 0, 4)).to.equal('MThd');
		expect(session).to.include({ stem: STEM, isNew: true, noteCount: 3 });
		const listing = recordingListing('sam@example.com', dir, [session]);
		expect(listing.split('\n')[0]).to.contain(': 1 session, 1 new, in ');
	});

	it('leaves a session it already has alone, and still lists it', async () => {
		await downloadRecordings(userId, dir);
		writeFileSync(join(dir, `${STEM}.jsonl`), `${SESSION_LOG}\n`);
		const [session] = await downloadRecordings(userId, dir);
		expect(readFileSync(join(dir, `${STEM}.jsonl`), 'utf8')).to.equal(`${SESSION_LOG}\n`);
		expect(session).to.include({ isNew: false, noteCount: 3 });
	});

	it('writes the MIDI file again when it has been deleted', async () => {
		await downloadRecordings(userId, dir);
		unlinkSync(join(dir, `${STEM}.mid`));
		const [session] = await downloadRecordings(userId, dir);
		expect(existsSync(join(dir, `${STEM}.mid`))).to.equal(true);
		expect(session.isNew).to.equal(false);
	});

	it('downloads only sessions since the date asked for, and only that user’s', async () => {
		await upload(userId, 'older', '2026-11-20T20:00:00.000Z', SESSION_LOG);
		await upload(
			new Types.ObjectId().toString(),
			'theirs',
			'2026-11-29T21:00:00Z',
			SESSION_LOG,
		);
		const sessions = await downloadRecordings(userId, dir, new Date('2026-11-25T00:00:00Z'));
		expect(sessions.map((session) => session.sessionId)).to.deep.equal([SESSION]);
	});

	it('keeps the log and says why when a session cannot be converted', async () => {
		await upload(
			userId,
			'headless',
			'2026-11-30T20:00:00.000Z',
			marker(0, 'enteredBackground'),
		);
		const sessions = await downloadRecordings(userId, dir);
		expect(sessions[1].problem).to.contain('sessionStarted');
		expect(existsSync(join(dir, '20261130T200000Z-headless.jsonl'))).to.equal(true);
		expect(existsSync(join(dir, '20261130T200000Z-headless.mid'))).to.equal(false);
	});

	it('lists start, duration, note count and device for every session', async () => {
		await upload(
			userId,
			'headless',
			'2026-11-30T20:00:00.000Z',
			marker(0, 'enteredBackground'),
		);
		const sessions = await downloadRecordings(userId, dir);
		const listing = recordingListing('sam@example.com', dir, sessions, 'America/Los_Angeles');
		expect(listing.split('\n')).to.deep.equal([
			`MIDI recordings for sam@example.com: 2 sessions, 2 new, in ${dir}`,
			`   Sun, 29 Nov 2026, 12:00  0:10:30       3 notes  Sam's iPad  ${STEM}.mid (new)`,
			"   Mon, 30 Nov 2026, 12:00  0:10:30  not converted: log has no usable sessionStarted line  Sam's iPad  20261130T200000Z-headless.mid (new)",
		]);
	});
});
