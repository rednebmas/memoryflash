import { bleClock, BleClock } from './bleClock';
import { decodeBlePacket } from './bleMidi';
import { channelMessages, fromHex, isNoteOff, isNoteOn, noteKey } from './midiBytes';
import { isMidi, LogLine, MarkerLine, MidiLine, SESSION_STARTED, sessionClock } from './sessionLog';

export type TimedEvent = { ms: number; bytes: number[] };
export type Track = { name: string; events: TimedEvent[] };
export type TimedMarker = { ms: number; text: string };
export type SessionMusic = { markers: TimedMarker[]; tracks: Track[] };

const LINK_CONNECTED = 'bluetoothLinkConnected';

const markerText = ({ marker, info }: MarkerLine) => {
	if (marker === SESSION_STARTED || !info) return marker;
	const details = Object.keys(info).map((key) => `${key}=${info[key]}`);
	return [marker, ...details].join(' ');
};

const bleEvents = (line: MidiLine, receivedMs: number, clock: BleClock): TimedEvent[] => {
	const messages = decodeBlePacket(fromHex(line.bytes));
	const times = clock.place(
		messages.map((message) => message.stamp),
		receivedMs,
	);
	return messages.map(({ message }, index) => ({ ms: times[index], bytes: message }));
};

const closeHangingNotes = (events: TimedEvent[]): TimedEvent[] => {
	const held = new Map<number, number[]>();
	for (const { bytes } of events) {
		if (isNoteOn(bytes)) held.set(noteKey(bytes), bytes);
		else if (isNoteOff(bytes)) held.delete(noteKey(bytes));
	}
	const end = events.length ? events[events.length - 1].ms : 0;
	const releases = [...held.values()].map(([status, note]) => ({
		ms: end,
		bytes: [0x80 | (status & 0x0f), note, 0],
	}));
	return [...events, ...releases];
};

const finished = (events: TimedEvent[]) =>
	closeHangingNotes(
		events
			.map((event) => ({ ...event, ms: Math.max(0, event.ms) }))
			.sort((a, b) => a.ms - b.ms),
	);

type Builder = {
	markers: TimedMarker[];
	tracks: Map<string, Track>;
	clocks: Map<string, BleClock>;
};

const entry = <T>(map: Map<string, T>, name: string, make: () => T): T => {
	const existing = map.get(name);
	if (existing) return existing;
	const made = make();
	map.set(name, made);
	return made;
};

const addMarker = ({ markers, clocks }: Builder, line: MarkerLine, ms: number) => {
	markers.push({ ms: Math.max(0, ms), text: markerText(line) });
	if (line.marker === LINK_CONNECTED) clocks.forEach((clock) => clock.reset());
};

const addMidi = ({ tracks, clocks }: Builder, line: MidiLine, ms: number) => {
	const name = `${line.source} (${line.transport})`;
	const events =
		line.transport === 'ble'
			? bleEvents(line, ms, entry(clocks, name, bleClock))
			: channelMessages(fromHex(line.bytes)).map((bytes) => ({ ms, bytes }));
	entry(tracks, name, () => ({ name, events: [] })).events.push(...events);
};

/** Every channel voice message of a session on one timeline, a track per transport and source. */
export const sessionMusic = (lines: LogLine[]): SessionMusic => {
	const msAt = sessionClock(lines);
	const builder: Builder = { markers: [], tracks: new Map(), clocks: new Map() };
	for (const line of lines) {
		if (isMidi(line)) addMidi(builder, line, msAt(line.host));
		else addMarker(builder, line, msAt(line.host));
	}
	const tracks = [...builder.tracks.values()];
	return {
		markers: builder.markers,
		tracks: tracks.map((track) => ({ ...track, events: finished(track.events) })),
	};
};

export const noteCount = ({ tracks }: SessionMusic) =>
	tracks.reduce(
		(count, track) => count + track.events.filter((e) => isNoteOn(e.bytes)).length,
		0,
	);
