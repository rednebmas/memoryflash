import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { join } from 'path';
import { MidiRecordingMeta } from '../../models/MidiRecording';
import { fetchRecording, inflateLog, listRecordings } from '../../services/midiRecordingService';
import { convertSession } from './convertSession';

const EVERYTHING = 1_000_000;

export type DownloadedSession = MidiRecordingMeta & {
	stem: string;
	isNew: boolean;
	noteCount?: number;
	problem?: string;
};

export const fileStem = ({ startedAt, sessionId }: MidiRecordingMeta) => {
	const stamp = startedAt.toISOString().replace(/[-:]|\.\d+/g, '');
	return `${stamp}-${sessionId.slice(0, 8).toLowerCase()}`;
};

const writeWhole = (path: string, content: Buffer) => {
	writeFileSync(`${path}.part`, content);
	renameSync(`${path}.part`, path);
};

const downloadLog = async (userId: string, sessionId: string, path: string) => {
	const { log } = await fetchRecording(userId, sessionId);
	writeWhole(path, inflateLog(Buffer.from(log, 'base64')));
};

const convert = (logPath: string, midiPath: string) => {
	try {
		const { midi, noteCount } = convertSession(readFileSync(logPath, 'utf8'));
		if (!existsSync(midiPath)) writeWhole(midiPath, midi);
		return { noteCount };
	} catch (error) {
		return { problem: (error as Error).message };
	}
};

/** Saves each recording's log, and a Standard MIDI File beside it, unless it is already there. */
export const downloadRecordings = async (userId: string, dir: string, since?: Date) => {
	mkdirSync(dir, { recursive: true });
	const { recordings } = await listRecordings(userId, { since, limit: EVERYTHING });
	const sessions: DownloadedSession[] = [];
	for (const meta of recordings) {
		const stem = fileStem(meta);
		const logPath = join(dir, `${stem}.jsonl`);
		const isNew = !existsSync(logPath);
		if (isNew) await downloadLog(userId, meta.sessionId, logPath);
		sessions.push({ ...meta, stem, isNew, ...convert(logPath, join(dir, `${stem}.mid`)) });
	}
	return sessions;
};
