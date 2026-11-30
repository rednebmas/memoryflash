import { dataLength, isChannelStatus, isStatus } from './midiBytes';

export type StampedMessage = { stamp: number; message: number[] };

type Reader = {
	high: number;
	low?: number;
	status?: number;
	data: number[];
	expectingStamp: boolean;
	messages: StampedMessage[];
};

const readData = (reader: Reader, byte: number) => {
	if (reader.status === undefined || reader.low === undefined) return;
	reader.data.push(byte);
	if (reader.data.length < dataLength(reader.status)) return;
	const stamp = (reader.high << 7) | reader.low;
	reader.messages.push({ stamp, message: [reader.status, ...reader.data] });
	reader.data = [];
	reader.expectingStamp = true;
};

const readStamp = (reader: Reader, byte: number) => {
	const low = byte & 0x7f;
	if (reader.low !== undefined && low < reader.low) reader.high = (reader.high + 1) & 0x3f;
	reader.low = low;
	reader.expectingStamp = false;
};

const readStatus = (reader: Reader, byte: number) => {
	reader.status = isChannelStatus(byte) ? byte : undefined;
	reader.data = [];
	reader.expectingStamp = reader.status === undefined;
};

/**
 * The channel voice messages in one BLE-MIDI characteristic value, each with its 13-bit
 * millisecond timestamp. System messages and SysEx are dropped.
 */
export const decodeBlePacket = (packet: number[]): StampedMessage[] => {
	if (packet.length < 2 || (packet[0] & 0xc0) !== 0x80) return [];
	const reader: Reader = {
		high: packet[0] & 0x3f,
		data: [],
		expectingStamp: true,
		messages: [],
	};
	for (const byte of packet.slice(1)) {
		if (!isStatus(byte)) readData(reader, byte);
		else if (reader.expectingStamp) readStamp(reader, byte);
		else readStatus(reader, byte);
	}
	return reader.messages;
};
