import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { basename, join } from 'path';
import { ConvertedSession, convertSession } from './convertSession';
import { sessionLine, unreadableLine } from './sessionLines';
import { writeWhole } from './writeWhole';

const LOG = '.jsonl';

export type LocalSession = { path: string; session?: ConvertedSession; problem?: string };

const logsIn = (path: string) => {
	if (!existsSync(path)) return [];
	if (!statSync(path).isDirectory()) return path.endsWith(LOG) ? [path] : [];
	return readdirSync(path)
		.filter((name) => name.endsWith(LOG))
		.sort()
		.map((name) => join(path, name));
};

/** The session logs named, and those directly inside each folder named, in name order. */
export const sessionFiles = (paths: string[]) => [...new Set(paths.flatMap(logsIn))];

export const midiPath = (logPath: string) => `${logPath.slice(0, -LOG.length)}.mid`;

/** Converts one log, replacing the MIDI file beside it: a log still being written grows between runs. */
export const convertFile = (path: string): LocalSession => {
	try {
		const session = convertSession(readFileSync(path, 'utf8'));
		writeWhole(midiPath(path), session.midi);
		return { path, session };
	} catch (error) {
		return { path, problem: (error as Error).message };
	}
};

const startOf = ({ session }: LocalSession) => session?.startedAt.getTime() ?? Infinity;

/** One line per session, oldest first; logs that could not be read come last. */
export const localListing = (sessions: LocalSession[], timeZone?: string) =>
	[...sessions]
		.sort((a, b) => startOf(a) - startOf(b))
		.map(({ path, session, problem }) =>
			session
				? sessionLine(basename(midiPath(path)), session, timeZone)
				: unreadableLine(basename(path), problem ?? 'unknown problem'),
		);
