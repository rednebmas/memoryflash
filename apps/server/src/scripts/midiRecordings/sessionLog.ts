import { z } from 'zod';

const zStamp = { wall: z.string(), host: z.number() };
const zMarkerLine = z.object({
	...zStamp,
	marker: z.string(),
	info: z.record(z.string()).optional(),
});
const zMidiLine = z.object({
	...zStamp,
	source: z.string(),
	transport: z.enum(['ble', 'coremidi']),
	bytes: z.string().regex(/^([0-9a-f]{2})*$/),
});
const zLine = z.union([zMidiLine, zMarkerLine]);

export type MarkerLine = z.infer<typeof zMarkerLine>;
export type MidiLine = z.infer<typeof zMidiLine>;
export type LogLine = MarkerLine | MidiLine;
export type SessionLog = { lines: LogLine[]; skipped: number };
export type SessionClock = (host: number) => number;

export const SESSION_STARTED = 'sessionStarted';
export const SESSION_ENDED = 'sessionEnded';
export const isMidi = (line: LogLine): line is MidiLine => 'bytes' in line;

const parseLine = (text: string): LogLine | null => {
	try {
		const result = zLine.safeParse(JSON.parse(text));
		return result.success ? result.data : null;
	} catch {
		return null;
	}
};

export const parseSessionLog = (text: string): SessionLog => {
	const parsed = text
		.split('\n')
		.filter((line) => line.trim())
		.map(parseLine);
	const lines = parsed.flatMap((line) => (line ? [line] : []));
	return { lines, skipped: parsed.length - lines.length };
};

export const markersNamed = (lines: LogLine[], name: string) =>
	lines.filter((line): line is MarkerLine => !isMidi(line) && line.marker === name);

const nanosPerTick = ({ info }: MarkerLine) => Number(info?.ticksNumer) / Number(info?.ticksDenom);

/** The `sessionStarted` line, which says when the session began and how to read `host`. */
export const sessionHeader = (lines: LogLine[]): MarkerLine => {
	const [header] = markersNamed(lines, SESSION_STARTED);
	const usable =
		header &&
		nanosPerTick(header) > 0 &&
		Number.isFinite(nanosPerTick(header) + Date.parse(header.wall));
	if (!usable) throw new Error(`log has no usable ${SESSION_STARTED} line`);
	return header;
};

/** Milliseconds since the session started, from a line's `host` ticks. */
export const sessionClock = (lines: LogLine[]): SessionClock => {
	const header = sessionHeader(lines);
	return (host) => ((host - header.host) * nanosPerTick(header)) / 1e6;
};
