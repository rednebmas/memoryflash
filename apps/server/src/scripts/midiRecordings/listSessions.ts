import { resolve } from 'path';
import { convertFile, localListing, sessionFiles } from './localSessions';

const USAGE = 'Usage: midi-sessions.sh <session.jsonl or folder>…';

const main = () => {
	const given = process.argv.slice(2);
	if (given.length === 0) throw new Error(USAGE);
	const from = process.env.MIDI_SESSIONS_CWD ?? process.cwd();
	const files = sessionFiles(given.map((path) => resolve(from, path)));
	if (files.length === 0) throw new Error(`No .jsonl session files in ${given.join(', ')}`);
	console.log(localListing(files.map(convertFile)).join('\n'));
};

try {
	main();
} catch (error) {
	console.error((error as Error).message);
	process.exit(1);
}
