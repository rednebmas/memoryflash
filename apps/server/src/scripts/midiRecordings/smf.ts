import { SessionMusic, TimedEvent } from './sessionMusic';

export const TICKS_PER_QUARTER = 500;
const MICROSECONDS_PER_QUARTER = 500_000;
const END_OF_TRACK = [0xff, 0x2f, 0x00];
const TRACK_NAME = 0x03;
const MARKER = 0x06;
const TEMPO = 0x51;

export const variableLength = (value: number): number[] => {
	const bytes = [value & 0x7f];
	for (let rest = value >>> 7; rest > 0; rest >>>= 7) bytes.unshift((rest & 0x7f) | 0x80);
	return bytes;
};

const uint = (value: number, bytes: number) => {
	const buffer = Buffer.alloc(bytes);
	buffer.writeUIntBE(value, 0, bytes);
	return buffer;
};

const chunk = (id: string, body: Buffer) =>
	Buffer.concat([Buffer.from(id), uint(body.length, 4), body]);
const meta = (type: number, data: number[]) => [
	0xff,
	type,
	...variableLength(data.length),
	...data,
];
const text = (type: number, value: string) => meta(type, [...Buffer.from(value)]);

const trackChunk = (events: TimedEvent[]) => {
	const body: number[] = [];
	let tick = 0;
	for (const { ms, bytes } of events) {
		const at = Math.max(tick, Math.round(ms));
		body.push(...variableLength(at - tick), ...bytes);
		tick = at;
	}
	return chunk('MTrk', Buffer.from([...body, 0, ...END_OF_TRACK]));
};

const conductorTrack = ({ markers }: SessionMusic) =>
	trackChunk([
		{ ms: 0, bytes: meta(TEMPO, [...uint(MICROSECONDS_PER_QUARTER, 3)]) },
		...markers.map((marker) => ({ ms: marker.ms, bytes: text(MARKER, marker.text) })),
	]);

/** A type 1 Standard MIDI File in which one tick is one millisecond. */
export const standardMidiFile = (music: SessionMusic): Buffer => {
	const tracks = music.tracks.map(({ name, events }) =>
		trackChunk([{ ms: 0, bytes: text(TRACK_NAME, name) }, ...events]),
	);
	const header = Buffer.concat([
		uint(1, 2),
		uint(tracks.length + 1, 2),
		uint(TICKS_PER_QUARTER, 2),
	]);
	return Buffer.concat([chunk('MThd', header), conductorTrack(music), ...tracks]);
};
