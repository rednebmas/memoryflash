import { DownloadedSession } from './downloadRecordings';
import { notesText, startText } from './sessionLines';

const pad = (value: number) => String(value).padStart(2, '0');

const duration = ({ startedAt, endedAt }: DownloadedSession) => {
	const seconds = Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000));
	const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60)];
	return `${hours}:${pad(minutes)}:${pad(seconds % 60)}`;
};

const notes = ({ noteCount, problem }: DownloadedSession) =>
	noteCount === undefined ? `not converted: ${problem}` : notesText(noteCount);

const row = (session: DownloadedSession, timeZone?: string) =>
	[
		' ',
		startText(session.startedAt, timeZone),
		duration(session),
		notes(session),
		session.deviceName,
		`${session.stem}.mid${session.isNew ? ' (new)' : ''}`,
	].join('  ');

export const recordingListing = (
	email: string,
	dir: string,
	sessions: DownloadedSession[],
	timeZone?: string,
) => {
	const added = sessions.filter((session) => session.isNew).length;
	const total = `${sessions.length} session${sessions.length === 1 ? '' : 's'}`;
	const title = `MIDI recordings for ${email}: ${total}, ${added} new, in ${dir}`;
	return [title, ...sessions.map((session) => row(session, timeZone))].join('\n');
};
