import { Request, Response, Router } from 'express';
import { notFound } from '../middleware';
import { getIPAddress } from '../utils';
import { authRouter } from './authRoute';
import { decksRouter } from './decksRouter';
import { coursesRouter } from './coursesRouter';
import { attemptsRouter } from './attemptsRoute';
import { cardsRouter } from './cardsRouter';
import { testRouter } from './testRouter';
import { feedRouter } from './feedRouter';
import { communityRouter } from './communityRouter';
import { bugReportRouter } from './bugReportRouter';
import { practiceSyncRouter } from './practiceSyncRouter';
import { midiRecordingsRouter } from './midiRecordingsRouter';
import { lessonsRouter } from './lessonsRouter';
import { appLinksRouter } from './appLinksRouter';

const router = Router();

router.get('/', (req: Request, res: Response) => {
	const ip = getIPAddress(req);
	return res.send(`Hello human, you are coming from ${ip}`);
});

router.use('/auth', authRouter);
router.use('/decks', decksRouter);
router.use('/courses', coursesRouter);
router.use('/attempts', attemptsRouter);
router.use('/cards', cardsRouter);
router.use('/feed', feedRouter);
router.use('/community', communityRouter);
router.use('/bug-reports', bugReportRouter);
router.use('/practice-sync', practiceSyncRouter);
router.use('/midi-recordings', midiRecordingsRouter);
router.use('/lessons', lessonsRouter);
router.use(appLinksRouter);

if (process.env.USE_MEMORY_DB === 'true') {
	router.use('/test', testRouter);
}

router.use(notFound);

export { router as api };
