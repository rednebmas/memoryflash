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

/** Milliseconds since the session started, from a line's `host` ticks. */
export const sessionClock = (lines: LogLine[]): SessionClock => {
	const header = lines.find(
		(line): line is MarkerLine => !isMidi(line) && line.marker === SESSION_STARTED,
	);
	if (!header) throw new Error(`log has no ${SESSION_STARTED} line`);
	const nanosPerTick =
		Number(header.info?.ticksNumer ?? 1) / Number(header.info?.ticksDenom ?? 1);
	return (host) => ((host - header.host) * nanosPerTick) / 1e6;
};
