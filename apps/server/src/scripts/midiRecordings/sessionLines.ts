import { ConvertedSession } from './convertSession';

const CLOCK = 'en-GB';

export const startText = (startedAt: Date, timeZone?: string) =>
	startedAt.toLocaleString(CLOCK, {
		timeZone,
		weekday: 'short',
		day: '2-digit',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});

const pad = (value: number) => String(value).padStart(2, '0');

/** A length of time as hours:minutes:seconds. */
export const durationText = (seconds: number) => {
	const whole = Math.max(0, Math.round(seconds));
	const [hours, minutes] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60)];
	return `${hours}:${pad(minutes)}:${pad(whole % 60)}`;
};

export const notesText = (noteCount: number) =>
	`${noteCount.toLocaleString('en-US')} note${noteCount === 1 ? '' : 's'}`.padStart(12);

const lastMidiText = ({ lastMidiAt }: ConvertedSession, timeZone?: string) =>
	lastMidiAt ? `last MIDI ${lastMidiAt.toLocaleTimeString(CLOCK, { timeZone })}` : 'no MIDI';

const markersText = ({ markers }: ConvertedSession) =>
	markers.map(({ name, count }) => `${name}×${count}`).join(' ') || 'no markers';

const stateText = ({ endReason }: ConvertedSession) =>
	endReason === undefined ? 'open' : `ended (${endReason})`;

const cutOffText = ({ skippedLines }: ConvertedSession) =>
	skippedLines ? [`${skippedLines} cut-off line${skippedLines === 1 ? '' : 's'}`] : [];

/** One line about one session log: when it started, its last MIDI, notes, markers and whether it ended. */
export const sessionLine = (file: string, session: ConvertedSession, timeZone?: string) =>
	[
		' ',
		startText(session.startedAt, timeZone),
		lastMidiText(session, timeZone),
		notesText(session.noteCount),
		markersText(session),
		stateText(session),
		file,
		...cutOffText(session),
	].join('  ');

export const unreadableLine = (file: string, problem: string) =>
	`   ${file}  could not be read: ${problem}`;
