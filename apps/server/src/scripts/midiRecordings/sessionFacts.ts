import {
	isMidi,
	LogLine,
	markersNamed,
	SESSION_ENDED,
	SESSION_STARTED,
	sessionHeader,
} from './sessionLog';

export type MarkerCount = { name: string; count: number };
export type SessionFacts = {
	startedAt: Date;
	lastMidiAt?: Date;
	markers: MarkerCount[];
	endReason?: string;
};

const UNSTATED = 'no reason given';
const BOOKENDS = [SESSION_STARTED, SESSION_ENDED];

const lastMidiAt = (lines: LogLine[]) => {
	const times = lines.filter(isMidi).map((line) => Date.parse(line.wall));
	return times.length ? new Date(Math.max(...times)) : undefined;
};

const markerCounts = (lines: LogLine[]): MarkerCount[] => {
	const counts = new Map<string, number>();
	for (const line of lines) {
		if (isMidi(line) || BOOKENDS.includes(line.marker)) continue;
		counts.set(line.marker, (counts.get(line.marker) ?? 0) + 1);
	}
	return [...counts].map(([name, count]) => ({ name, count }));
};

const endReason = (lines: LogLine[]) => {
	const ended = markersNamed(lines, SESSION_ENDED);
	return ended.length ? (ended[ended.length - 1].info?.reason ?? UNSTATED) : undefined;
};

/** What a session log says about itself. A session with no `endReason` is still being written, or was cut short. */
export const sessionFacts = (lines: LogLine[]): SessionFacts => ({
	startedAt: new Date(sessionHeader(lines).wall),
	lastMidiAt: lastMidiAt(lines),
	markers: markerCounts(lines),
	endReason: endReason(lines),
});
