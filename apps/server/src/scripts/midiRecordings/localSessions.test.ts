import { expect } from 'chai';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { convertFile, localListing, sessionFiles } from './localSessions';
import { marker, midi, SESSION_LOG, sessionStarted } from './testSession';

const HOUR = 3_600_000;
const LATER = [
	sessionStarted(HOUR),
	midi(HOUR + 1000, 'coremidi', 'Nord Stage 4', '903c64'),
	marker(HOUR + 301_000, 'sessionEnded', { reason: 'silence' }),
].join('\n');

describe('local session logs', () => {
	let dir: string;
	const path = (name: string) => join(dir, name);

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), 'midi-sessions-'));
		writeFileSync(path('a-later.jsonl'), LATER);
		writeFileSync(path('b-earlier.jsonl'), SESSION_LOG);
		writeFileSync(path('c-broken.jsonl'), marker(0, 'enteredBackground'));
		writeFileSync(path('notes.txt'), 'not a session');
		mkdirSync(path('nested'));
		writeFileSync(path('nested/deep.jsonl'), LATER);
	});

	it('finds the logs directly inside a folder in name order, and logs named one by one', () => {
		const inFolder = ['a-later.jsonl', 'b-earlier.jsonl', 'c-broken.jsonl'].map(path);
		expect(sessionFiles([dir])).to.deep.equal(inFolder);
		expect(sessionFiles([path('b-earlier.jsonl'), dir])).to.deep.equal([
			path('b-earlier.jsonl'),
			path('a-later.jsonl'),
			path('c-broken.jsonl'),
		]);
		expect(sessionFiles([path('notes.txt'), path('missing')])).to.deep.equal([]);
	});

	it('lists sessions oldest first, with a log it could not read last', () => {
		const listing = localListing(sessionFiles([dir]).map(convertFile), 'America/Los_Angeles');
		expect(listing).to.deep.equal([
			'   Sun, 29 Nov 2026, 12:00  last MIDI 12:00:03       3 notes  enteredBackground×1 bluetoothLinkDisconnected×1  open  b-earlier.mid  1 cut-off line',
			'   Sun, 29 Nov 2026, 13:00  last MIDI 13:00:01        1 note  no markers  ended (silence)  a-later.mid',
			'   c-broken.jsonl  could not be read: log has no usable sessionStarted line',
		]);
		expect(existsSync(path('c-broken.mid'))).to.equal(false);
	});

	it('writes the MIDI file again each time, because an open log keeps growing', () => {
		writeFileSync(path('b-earlier.mid'), 'stale');
		convertFile(path('b-earlier.jsonl'));
		const first = readFileSync(path('b-earlier.mid'));
		expect(first.toString('ascii', 0, 4)).to.equal('MThd');
		const grown = [
			...SESSION_LOG.split('\n').slice(0, -1),
			midi(4000, 'ble', 'MD-BT01', '8fd0904064'),
		];
		writeFileSync(path('b-earlier.jsonl'), grown.join('\n'));
		const { session } = convertFile(path('b-earlier.jsonl'));
		expect(session?.noteCount).to.equal(4);
		expect(readFileSync(path('b-earlier.mid')).length).to.be.greaterThan(first.length);
	});
});
