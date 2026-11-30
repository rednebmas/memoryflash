import { SessionFacts, sessionFacts } from './sessionFacts';
import { parseSessionLog } from './sessionLog';
import { noteCount, sessionMusic } from './sessionMusic';
import { standardMidiFile } from './smf';

export type ConvertedSession = SessionFacts & {
	midi: Buffer;
	noteCount: number;
	skippedLines: number;
};

export const convertSession = (logText: string): ConvertedSession => {
	const { lines, skipped } = parseSessionLog(logText);
	const music = sessionMusic(lines);
	return {
		...sessionFacts(lines),
		midi: standardMidiFile(music),
		noteCount: noteCount(music),
		skippedLines: skipped,
	};
};
