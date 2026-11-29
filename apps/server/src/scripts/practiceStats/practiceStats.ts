import mongoose from 'mongoose';
import { parseArgs } from 'util';
import { writtenChordNames } from 'MemoryFlashCore/src/lib/chordNames';
import { normalizeTimezone } from 'MemoryFlashCore/src/redux/util/dates';
import Attempt from '../../models/Attempt';
import { Card, CardDoc } from '../../models/Card';
import { Deck } from '../../models/Deck';
import { User } from '../../models/User';
import { UserDeckStats } from '../../models/UserDeckStats';
import { UserStats } from '../../models/UserStats';
import { distinct } from './practiceDays';
import { PracticeData, practiceReport } from './practiceReport';

const USAGE = 'Usage: practice-stats.sh <email> [--days 14] [--weeks 8]';
const READ_ONLY = { autoIndex: false, autoCreate: false };

const cardLabel = ({ question, uid }: CardDoc) => {
	const text = question.presentationModes?.flatMap((m) => ('text' in m ? [m.text] : []))[0];
	const chords = 'voices' in question ? writtenChordNames(question).filter(Boolean) : [];
	return text || chords.join(' ') || uid;
};

const load = async (email: string): Promise<PracticeData> => {
	const { _id: userId } = await User.findOne({ email }).orFail();
	const [attempts, deckStats, userStats] = await Promise.all([
		Attempt.find({ userId }).sort({ attemptedAt: 1 }).lean(),
		UserDeckStats.find({ userId }).lean(),
		UserStats.findOne({ userId }).lean(),
	]);
	const deckIds = distinct(attempts.map((a) => a.deckId));
	const [decks, cards] = await Promise.all([
		Deck.find({ _id: { $in: deckIds } }).lean(),
		Card.find({ deckId: { $in: deckIds } }),
	]);
	return {
		email,
		timezone: normalizeTimezone(userStats?.timezone),
		streak: userStats ?? undefined,
		attempts,
		decks: decks.map((deck) => ({
			id: String(deck._id),
			name: deck.name,
			cardCount: deck.cardCount ?? 0,
			stats: deckStats.find((s) => String(s.deckId) === String(deck._id)),
		})),
		cardLabels: Object.fromEntries(cards.map((card) => [String(card._id), cardLabel(card)])),
	};
};

const main = async () => {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: {
			days: { type: 'string', default: '14' },
			weeks: { type: 'string', default: '8' },
		},
	});
	const [email] = positionals;
	if (!email) throw new Error(USAGE);
	await mongoose.connect(process.env.MONGO_URI!, READ_ONLY);
	const data = await load(email);
	await mongoose.disconnect();
	const options = { days: Number(values.days), weeks: Number(values.weeks), now: new Date() };
	console.log(practiceReport(data, options));
};

main().catch((err: Error) => {
	console.error(err.message);
	process.exit(1);
});
