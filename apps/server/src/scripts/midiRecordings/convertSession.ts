import { parseSessionLog } from './sessionLog';
import { noteCount, sessionMusic } from './sessionMusic';
import { standardMidiFile } from './smf';

export type ConvertedSession = { midi: Buffer; noteCount: number; skippedLines: number };

export const convertSession = (logText: string): ConvertedSession => {
	const { lines, skipped } = parseSessionLog(logText);
	const music = sessionMusic(lines);
	return { midi: standardMidiFile(music), noteCount: noteCount(music), skippedLines: skipped };
};
