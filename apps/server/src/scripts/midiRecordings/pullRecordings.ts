import mongoose from 'mongoose';
import { homedir } from 'os';
import { join } from 'path';
import { parseArgs } from 'util';
import { downloadRecordings } from './downloadRecordings';
import { READ_ONLY, run, sinceDate, userIdFor } from '../prodScript';
import { recordingListing } from './recordingListing';

const USAGE = 'Usage: midi-recordings.sh <email> [--since YYYY-MM-DD]';
const DEFAULT_DIR = join(homedir(), 'Library', 'Application Support', 'piano-coach', 'midi');

const main = async () => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { since: { type: 'string' } },
	});
	const [email] = positionals;
	if (!email) throw new Error(USAGE);
	const dir = process.env.MIDI_RECORDINGS_DIR ?? DEFAULT_DIR;
	await mongoose.connect(process.env.MONGO_URI!, READ_ONLY);
	const userId = await userIdFor(email);
	const sessions = await downloadRecordings(userId, dir, sinceDate(values.since, USAGE));
	await mongoose.disconnect();
	console.log(recordingListing(email, dir, sessions));
};

run(main);
