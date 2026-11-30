import { expect } from 'chai';
import { convertSession } from './convertSession';
import { sessionLine, unreadableLine } from './sessionLines';
import { marker, midi, SESSION_LOG, sessionStarted } from './testSession';

const PACIFIC = 'America/Los_Angeles';
const line = (log: string[], file = 'evening.mid') =>
	sessionLine(file, convertSession(log.join('\n')), PACIFIC);

const ENDED = [
	sessionStarted(),
	midi(1000, 'coremidi', 'Nord Stage 4', '903c64'),
	marker(2000, 'enteredBackground'),
	marker(3000, 'enteredForeground'),
	marker(4000, 'enteredBackground'),
	midi(65_000, 'coremidi', 'Nord Stage 4', '803c00'),
	marker(365_000, 'sessionEnded', { reason: 'silence' }),
];

describe('sessionLine', () => {
	it('says a session with no sessionEnded line is open, and counts a line cut off mid-write', () => {
		expect(sessionLine('live.mid', convertSession(SESSION_LOG), PACIFIC)).to.equal(
			'   Sun, 29 Nov 2026, 12:00  last MIDI 12:00:03       3 notes  enteredBackground×1 bluetoothLinkDisconnected×1  open  live.mid  1 cut-off line',
		);
	});

	it('gives the reason a session ended and each marker with how often it was seen', () => {
		expect(line(ENDED)).to.equal(
			'   Sun, 29 Nov 2026, 12:00  last MIDI 12:01:05        1 note  enteredBackground×2 enteredForeground×1  ended (silence)  evening.mid',
		);
	});

	it('leaves sessionStarted and sessionEnded out of the markers', () => {
		const stopped = [sessionStarted(), marker(500, 'sessionEnded', { reason: 'stopped' })];
		expect(line(stopped)).to.equal(
			'   Sun, 29 Nov 2026, 12:00  no MIDI       0 notes  no markers  ended (stopped)  evening.mid',
		);
	});

	it('still calls a session ended when the line gives no reason', () => {
		expect(line([sessionStarted(), marker(500, 'sessionEnded')])).to.contain(
			'ended (no reason given)',
		);
	});

	it('counts every line it could not read', () => {
		const garbled = [sessionStarted(), 'not json', '{"bytes":"80'];
		expect(line(garbled)).to.match(/open {2}evening\.mid {2}2 cut-off lines$/);
	});

	it('names a log that could not be read and why', () => {
		expect(unreadableLine('broken.jsonl', 'log has no usable sessionStarted line')).to.equal(
			'   broken.jsonl  could not be read: log has no usable sessionStarted line',
		);
	});
});
