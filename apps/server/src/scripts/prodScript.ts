import { User } from '../models/User';

export const READ_ONLY = { autoIndex: false, autoCreate: false };

export const userIdFor = async (email: string) =>
	String((await User.findOne({ email }).orFail(new Error(`No account for ${email}`)))._id);

/** Local midnight at the start of a `YYYY-MM-DD` day. */
export const sinceDate = (day: string | undefined, usage: string) => {
	if (!day) return undefined;
	const date = new Date(`${day}T00:00:00`);
	if (Number.isNaN(date.getTime())) throw new Error(usage);
	return date;
};

export const run = (main: () => Promise<void>) =>
	main().catch((err: Error) => {
		console.error(err.message);
		process.exit(1);
	});
