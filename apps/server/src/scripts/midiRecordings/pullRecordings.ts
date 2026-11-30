import mongoose from 'mongoose';
import { homedir } from 'os';
import { join } from 'path';
import { parseArgs } from 'util';
import { User } from '../../models/User';
import { downloadRecordings } from './downloadRecordings';
import { recordingListing } from './recordingListing';

const USAGE = 'Usage: midi-recordings.sh <email> [--since YYYY-MM-DD]';
const READ_ONLY = { autoIndex: false, autoCreate: false };
const DEFAULT_DIR = join(homedir(), 'Library', 'Application Support', 'piano-coach', 'midi');

const sinceDate = (day?: string) => {
	if (!day) return undefined;
	const date = new Date(`${day}T00:00:00`);
	if (Number.isNaN(date.getTime())) throw new Error(USAGE);
	return date;
};

const main = async () => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { since: { type: 'string' } },
	});
	const [email] = positionals;
	if (!email) throw new Error(USAGE);
	const dir = process.env.MIDI_RECORDINGS_DIR ?? DEFAULT_DIR;
	await mongoose.connect(process.env.MONGO_URI!, READ_ONLY);
	const { _id } = await User.findOne({ email }).orFail();
	const sessions = await downloadRecordings(String(_id), dir, sinceDate(values.since));
	await mongoose.disconnect();
	console.log(recordingListing(email, dir, sessions));
};

main().catch((err: Error) => {
	console.error(err.message);
	process.exit(1);
});
