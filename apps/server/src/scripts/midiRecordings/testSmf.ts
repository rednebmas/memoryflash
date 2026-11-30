export type ReadEvent = { tick: number; bytes: number[] };
export type ReadSmf = { format: number; division: number; tracks: ReadEvent[][] };

const META = 0xff;

const readVariableLength = (data: Buffer, at: number) => {
	let value = 0;
	let next = at;
	do value = (value << 7) | (data[next] & 0x7f);
	while (data[next++] & 0x80);
	return { value, next };
};

const eventLength = (data: Buffer, at: number) => {
	if (data[at] !== META) return (data[at] & 0xe0) === 0xc0 ? 2 : 3;
	const length = readVariableLength(data, at + 2);
	return length.next - at + length.value;
};

const readTrack = (data: Buffer): ReadEvent[] => {
	const events: ReadEvent[] = [];
	let tick = 0;
	for (let at = 0; at < data.length;) {
		const delta = readVariableLength(data, at);
		tick += delta.value;
		const end = delta.next + eventLength(data, delta.next);
		events.push({ tick, bytes: [...data.subarray(delta.next, end)] });
		at = end;
	}
	return events;
};

/** Reads back the files `standardMidiFile` writes: no running status, no SysEx. */
export const readSmf = (file: Buffer): ReadSmf => {
	const tracks: ReadEvent[][] = [];
	for (let at = 14; at < file.length;) {
		const length = file.readUInt32BE(at + 4);
		if (file.toString('ascii', at, at + 4) === 'MTrk') {
			tracks.push(readTrack(file.subarray(at + 8, at + 8 + length)));
		}
		at += 8 + length;
	}
	return { format: file.readUInt16BE(8), division: file.readUInt16BE(12), tracks };
};

export const metaText = (event: ReadEvent) => Buffer.from(event.bytes.slice(3)).toString();
