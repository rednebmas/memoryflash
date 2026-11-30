import { DownloadedSession } from './downloadRecordings';

const pad = (value: number) => String(value).padStart(2, '0');

const startOf = ({ startedAt }: DownloadedSession, timeZone?: string) =>
	startedAt.toLocaleString('en-GB', {
		timeZone,
		weekday: 'short',
		day: '2-digit',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});

const duration = ({ startedAt, endedAt }: DownloadedSession) => {
	const seconds = Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000));
	const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60)];
	return `${hours}:${pad(minutes)}:${pad(seconds % 60)}`;
};

const notes = ({ noteCount, problem }: DownloadedSession) =>
	noteCount === undefined
		? `not converted: ${problem}`
		: `${noteCount.toLocaleString('en-US')} notes`;

const row = (session: DownloadedSession, timeZone?: string) =>
	[
		' ',
		startOf(session, timeZone),
		duration(session),
		notes(session).padStart(12),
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
