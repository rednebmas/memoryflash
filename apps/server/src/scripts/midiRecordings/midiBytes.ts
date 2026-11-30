const REAL_TIME = 0xf8;
const SYSTEM = 0xf0;

export const fromHex = (hex: string) => (hex.match(/../g) ?? []).map((pair) => parseInt(pair, 16));
export const isStatus = (byte: number) => (byte & 0x80) !== 0;
export const isChannelStatus = (byte: number) => isStatus(byte) && byte < SYSTEM;
export const dataLength = (status: number) => ((status & 0xe0) === 0xc0 ? 1 : 2);

const kind = (message: number[]) => message[0] & 0xf0;
export const isNoteOn = (message: number[]) => kind(message) === 0x90 && message[2] > 0;
export const isNoteOff = (message: number[]) =>
	kind(message) === 0x80 || (kind(message) === 0x90 && message[2] === 0);
export const noteKey = (message: number[]) => ((message[0] & 0x0f) << 8) | message[1];

/** The channel voice messages in a MIDI 1.0 byte stream; system messages and SysEx are dropped. */
export const channelMessages = (bytes: number[]): number[][] => {
	const messages: number[][] = [];
	let status: number | undefined;
	let data: number[] = [];
	for (const byte of bytes) {
		if (byte >= REAL_TIME) continue;
		if (isStatus(byte)) {
			status = isChannelStatus(byte) ? byte : undefined;
			data = [];
		} else if (status !== undefined) {
			data.push(byte);
			if (data.length === dataLength(status)) {
				messages.push([status, ...data]);
				data = [];
			}
		}
	}
	return messages;
};
