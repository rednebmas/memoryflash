import { expect } from 'chai';
import { convertSession } from './convertSession';
import { parseSessionLog } from './sessionLog';
import { TICKS_PER_QUARTER, variableLength } from './smf';
import { marker, SESSION_LOG } from './testSession';
import { metaText, readSmf } from './testSmf';

const TEMPO_120 = [0xff, 0x51, 0x03, 0x07, 0xa1, 0x20];
const END_OF_TRACK = [0xff, 0x2f, 0x00];

describe('parseSessionLog', () => {
	it('skips a last line cut off mid-write and keeps unknown markers', () => {
		const log = parseSessionLog(`${SESSION_LOG}\n${marker(4000, 'somethingNew')}`);
		expect(log.skipped).to.equal(1);
		expect(log.lines).to.have.length(8);
	});
});

describe('convertSession', () => {
	const converted = convertSession(SESSION_LOG);
	const smf = readSmf(converted.midi);
	const [conductor, nord, bluetooth] = smf.tracks;

	it('writes a type 1 file in which one tick is one millisecond', () => {
		expect(converted.midi.toString('ascii', 0, 4)).to.equal('MThd');
		expect([smf.format, smf.division, smf.tracks.length]).to.deep.equal([1, 500, 3]);
		expect(TICKS_PER_QUARTER).to.equal(500);
		expect(conductor[0]).to.deep.equal({ tick: 0, bytes: TEMPO_120 });
	});

	it('puts the lifecycle markers on the first track at the time they happened', () => {
		const markers = conductor.slice(1, -1).map((event) => [event.tick, metaText(event)]);
		expect(markers).to.deep.equal([
			[0, 'sessionStarted'],
			[2500, 'enteredBackground'],
			[2600, 'bluetoothLinkDisconnected name=MD-BT01'],
		]);
		expect(conductor[conductor.length - 1].bytes).to.deep.equal(END_OF_TRACK);
	});

	it('gives each source its own named track and splits a packet holding two messages', () => {
		expect(metaText(nord[0])).to.equal('Nord Stage 4 (coremidi)');
		expect(metaText(bluetooth[0])).to.equal('MD-BT01 (ble)');
		expect(nord.slice(1, 4)).to.deep.equal([
			{ tick: 1000, bytes: [0x90, 60, 100] },
			{ tick: 1000, bytes: [0x90, 62, 100] },
			{ tick: 1500, bytes: [0x80, 60, 0] },
		]);
	});

	it('releases a note still held when the session ends', () => {
		expect(nord.slice(4)).to.deep.equal([
			{ tick: 1500, bytes: [0x80, 62, 0] },
			{ tick: 1500, bytes: END_OF_TRACK },
		]);
	});

	it('times Bluetooth messages from the keyboard clock', () => {
		expect(bluetooth.slice(1, -1)).to.deep.equal([
			{ tick: 2000, bytes: [0x90, 64, 100] },
			{ tick: 3000, bytes: [0x80, 64, 0] },
		]);
	});

	it('counts the notes played and the lines it could not read', () => {
		expect(converted.noteCount).to.equal(3);
		expect(converted.skippedLines).to.equal(1);
	});

	it('refuses a log without a usable sessionStarted line', () => {
		const noTicks = marker(0, 'sessionStarted', { format: '1' });
		expect(() => convertSession(marker(0, 'enteredBackground'))).to.throw('sessionStarted');
		expect(() => convertSession(noTicks)).to.throw('no usable sessionStarted line');
	});
});

describe('variableLength', () => {
	it('encodes delta times the way Standard MIDI Files expect', () => {
		expect(variableLength(0)).to.deep.equal([0x00]);
		expect(variableLength(127)).to.deep.equal([0x7f]);
		expect(variableLength(128)).to.deep.equal([0x81, 0x00]);
		expect(variableLength(0x0fffffff)).to.deep.equal([0xff, 0xff, 0xff, 0x7f]);
	});
});
