import { expect } from 'chai';
import { decodeBlePacket } from './bleMidi';
import { channelMessages, fromHex } from './midiBytes';

const NOTE_ON = [0x90, 60, 100];
const NOTE_OFF = [0x80, 60, 0];

describe('decodeBlePacket', () => {
	it('reads one message with its 13-bit millisecond timestamp', () => {
		expect(decodeBlePacket([0x81, 0xfa, ...NOTE_ON])).to.deep.equal([
			{ stamp: (1 << 7) | 0x7a, message: NOTE_ON },
		]);
	});

	it('reads several messages batched in one packet, each with its own timestamp', () => {
		const packet = [0x81, 0xfa, ...NOTE_ON, 0xfb, ...NOTE_OFF];
		expect(decodeBlePacket(packet)).to.deep.equal([
			{ stamp: 250, message: NOTE_ON },
			{ stamp: 251, message: NOTE_OFF },
		]);
	});

	it('follows running status, with and without a new timestamp', () => {
		const packet = [0x80, 0x80, ...NOTE_ON, 62, 90, 0x85, 64, 80];
		expect(decodeBlePacket(packet)).to.deep.equal([
			{ stamp: 0, message: NOTE_ON },
			{ stamp: 0, message: [0x90, 62, 90] },
			{ stamp: 5, message: [0x90, 64, 80] },
		]);
	});

	it('carries into the high bits when the low seven bits wrap inside a packet', () => {
		const packet = [0x80, 0xff, ...NOTE_ON, 0x81, ...NOTE_OFF];
		expect(decodeBlePacket(packet).map((message) => message.stamp)).to.deep.equal([127, 129]);
	});

	it('reads a two-byte program change', () => {
		expect(decodeBlePacket([0x80, 0x80, 0xc0, 5, 0x81, ...NOTE_ON])).to.deep.equal([
			{ stamp: 0, message: [0xc0, 5] },
			{ stamp: 1, message: NOTE_ON },
		]);
	});

	it('drops real-time messages and SysEx', () => {
		const realTime = [0x80, 0x80, 0xf8, 0x81, ...NOTE_ON];
		const sysEx = [0x80, 0x80, 0xf0, 0x7e, 0x7f, 0x81, 0xf7, 0x82, ...NOTE_ON];
		expect(decodeBlePacket(realTime)).to.deep.equal([{ stamp: 1, message: NOTE_ON }]);
		expect(decodeBlePacket(sysEx)).to.deep.equal([{ stamp: 2, message: NOTE_ON }]);
	});

	it('returns nothing for bytes that are not a BLE-MIDI packet', () => {
		expect(decodeBlePacket([0x80])).to.deep.equal([]);
		expect(decodeBlePacket([0x40, 0x80, ...NOTE_ON])).to.deep.equal([]);
	});
});

describe('channelMessages', () => {
	it('splits a packet that holds two messages', () => {
		expect(channelMessages(fromHex('903c64803c00'))).to.deep.equal([NOTE_ON, NOTE_OFF]);
	});

	it('follows running status and two-byte messages', () => {
		expect(channelMessages(fromHex('903c643e50c005'))).to.deep.equal([
			NOTE_ON,
			[0x90, 62, 80],
			[0xc0, 5],
		]);
	});

	it('drops SysEx, system common and real-time bytes, even mid-message', () => {
		expect(channelMessages(fromHex('f07e7ff7f2010290f83c64'))).to.deep.equal([NOTE_ON]);
	});
});
