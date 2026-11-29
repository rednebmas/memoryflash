import { Router } from 'express';
import { isAuthenticated } from '../middleware';
import {
	getDeckForUser,
	createDeck,
	addCardsToDeck,
	renameDeck,
	deleteDeckById,
	updateDeckVisibility,
	getDeckPreview,
	importDeck,
	getOwnedDeck,
} from '../services/deckService';
import { getExistingChordCards, saveGeneratedCards } from '../services/aiCardService';
import { getGenerationJob, startGenerationJob } from '../services/aiGenerationJobs';
import { User } from 'MemoryFlashCore/src/types/User';
import { getDeckStats, setUserDeckStats } from '../services/statsService';
import { zSchedulerSettings } from 'MemoryFlashCore/src/lib/schedulers/types';
import { zRhythmSettings } from 'MemoryFlashCore/src/lib/rhythm/types';
import { zSkippedCards } from 'MemoryFlashCore/src/lib/skippedCards';
import { Err } from '../middleware/errorHandler';

const router = Router();

router.post('/', isAuthenticated, async (req, res, next) => {
	try {
		const { courseId, name } = req.body;
		const deck = await createDeck(courseId, name);
		return res.json({ deck });
	} catch (error) {
		next(error);
	}
});

router.get('/:id', isAuthenticated, async (req, res, next) => {
	try {
		const { course, deck, cards, attempts, userDeckStats } = await getDeckForUser(
			req.params.id,
			req.user as User,
		);
		return res.json({
			course,
			deck,
			cards,
			attempts,
			userDeckStats,
		});
	} catch (error) {
		next(error);
	}
});

router.get('/:id/stats', isAuthenticated, async (req, res, next) => {
	try {
		return res.json(
			await getDeckStats(
				req.params.id,
				req.user as User,
				req.headers['user-time-zone'] as string,
			),
		);
	} catch (error) {
		next(error);
	}
});

router.get('/:id/preview', async (req, res, next) => {
	try {
		const preview = await getDeckPreview(req.params.id);
		if (!preview) return res.status(404).json({ error: 'Not found' });
		return res.json(preview);
	} catch (error) {
		next(error);
	}
});

router.post('/:id/cards', isAuthenticated, async (req, res, next) => {
	try {
		const { questions, answer, groups } = req.body;
		const cards = await addCardsToDeck(
			req.params.id,
			questions,
			(req.user as User)._id.toString(),
			answer,
			groups,
		);
		return res.json({ cards });
	} catch (error) {
		next(error);
	}
});

router.post('/:id/generate-cards', isAuthenticated, async (req, res, next) => {
	try {
		const deck = await getOwnedDeck(req.params.id, (req.user as User)._id.toString());
		if (!deck) return res.status(404).json({ error: 'Not found or not authorized' });
		const existing = await getExistingChordCards(req.params.id);
		const userId = (req.user as User)._id.toString();
		return res.json({ jobId: startGenerationJob(userId, req.body, existing) });
	} catch (error) {
		next(error);
	}
});

router.get('/:id/generate-cards/:jobId', isAuthenticated, (req, res, next) => {
	try {
		return res.json(getGenerationJob(req.params.jobId, (req.user as User)._id.toString()));
	} catch (error) {
		next(error);
	}
});

router.post('/:id/generated-cards', isAuthenticated, async (req, res, next) => {
	try {
		const userId = (req.user as User)._id.toString();
		const deck = await getOwnedDeck(req.params.id, userId);
		if (!deck) return res.status(404).json({ error: 'Not found or not authorized' });
		return res.json({ cards: await saveGeneratedCards(req.params.id, req.body.cards, userId) });
	} catch (error) {
		next(error);
	}
});

router.patch('/:id', isAuthenticated, async (req, res, next) => {
	try {
		const deck = await renameDeck(
			req.params.id,
			req.body.name,
			(req.user as User)._id.toString(),
		);
		return res.json({ deck });
	} catch (error) {
		next(error);
	}
});

router.patch('/:id/hidden-cards', isAuthenticated, async (req, res, next) => {
	try {
		const stats = await setUserDeckStats(req.params.id, (req.user as User)._id.toString(), {
			hiddenCardIds: req.body.hiddenCardIds || [],
		});
		return res.json({ stats });
	} catch (error) {
		next(error);
	}
});

router.patch('/:id/skipped-cards', isAuthenticated, async (req, res, next) => {
	try {
		const skippedCards = zSkippedCards.safeParse(req.body.skippedCards);
		if (!skippedCards.success) throw new Err('Invalid skipped cards', 400);
		const stats = await setUserDeckStats(req.params.id, (req.user as User)._id.toString(), {
			skippedCards: skippedCards.data,
		});
		return res.json({ stats });
	} catch (error) {
		next(error);
	}
});

router.patch('/:id/scheduler', isAuthenticated, async (req, res, next) => {
	try {
		const settings = zSchedulerSettings.safeParse(req.body);
		if (!settings.success) throw new Err('Invalid scheduler settings', 400);
		const stats = await setUserDeckStats(
			req.params.id,
			(req.user as User)._id.toString(),
			settings.data,
		);
		return res.json({ stats });
	} catch (error) {
		next(error);
	}
});

router.patch('/:id/rhythm', isAuthenticated, async (req, res, next) => {
	try {
		const rhythm = zRhythmSettings.safeParse(req.body.rhythm);
		if (!rhythm.success) throw new Err('Invalid rhythm settings', 400);
		const stats = await setUserDeckStats(req.params.id, (req.user as User)._id.toString(), {
			rhythm: rhythm.data,
		});
		return res.json({ stats });
	} catch (error) {
		next(error);
	}
});

router.patch('/:id/visibility', isAuthenticated, async (req, res, next) => {
	try {
		const deck = await updateDeckVisibility(
			req.params.id,
			req.body.visibility,
			(req.user as User)._id.toString(),
		);
		if (!deck) return res.status(404).json({ error: 'Not found or not authorized' });
		return res.json({ deck });
	} catch (error) {
		next(error);
	}
});

router.post('/:id/import', isAuthenticated, async (req, res, next) => {
	try {
		const result = await importDeck(
			req.params.id,
			(req.user as User)._id.toString(),
			req.body.courseId,
		);
		if (!result) return res.status(404).json({ error: 'Not found' });
		return res.json(result);
	} catch (error) {
		next(error);
	}
});

router.delete('/:id', isAuthenticated, async (req, res, next) => {
	try {
		await deleteDeckById(req.params.id, (req.user as User)._id.toString());
		return res.json({});
	} catch (error) {
		next(error);
	}
});

export { router as decksRouter };
