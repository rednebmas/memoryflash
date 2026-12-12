import { Router } from 'express';
import { z } from 'zod';
import { isAuthenticated } from '../middleware';
import { RESULT_KINDS } from '../models/LessonResult';
import { zLessonDate } from '../services/lessonBundle';
import { openLessonPage } from '../services/lessonLinks';
import { listResults, storeResults } from '../services/lessonResultService';
import { listInk, storeInk } from '../services/lessonInkService';
import { fetchLesson, listLessons } from '../services/lessonService';
import { fetchTab } from '../services/lessonTabService';
import { zId, zInstant } from '../utils/zodTypes';
import { answering, parse, userIdOf } from './requestHelpers';

const zName = z.string().min(1).max(100);
const zResult = z.object({
	id: zId,
	kind: z.enum(RESULT_KINDS),
	lessonId: zName,
	targetId: zName,
	at: zInstant,
	device: z.string().max(200),
	body: z.string().max(4000),
});
const zResults = z.object({ results: z.array(zResult).min(1).max(500) });
const zCursor = z.union([
	z.literal('').transform(() => undefined),
	z.string().regex(/^[0-9a-f]{24}$/),
]);
const zPage = z.object({
	after: zCursor.optional(),
	limit: z.coerce.number().int().min(1).max(1000).optional(),
});
const zInk = z.object({
	lessonId: zName,
	page: z.number().int().min(1).max(999),
	drawing: z.string().max(7_000_000),
	changedAt: zInstant,
	device: z.string().max(200),
});
const zInks = z.object({ ink: z.array(zInk).min(1).max(20) });
const zInkPage = zPage.extend({ limit: z.coerce.number().int().min(1).max(200).optional() });
const zFetch = z.object({ id: zId });

const router = Router();

router.get('/open/:date', (req, res, next) => {
	const date = zLessonDate.safeParse(req.params.date);
	if (!date.success) return next();
	res.type('html').send(openLessonPage(date.data));
});

router.get(
	'/',
	isAuthenticated,
	answering((req) => listLessons(userIdOf(req))),
);

router.post(
	'/results',
	isAuthenticated,
	answering((req) => storeResults(userIdOf(req), parse(zResults, req.body).results)),
);

router.get(
	'/results',
	isAuthenticated,
	answering((req) => listResults(userIdOf(req), parse(zPage, req.query))),
);

router.post(
	'/ink',
	isAuthenticated,
	answering((req) => storeInk(userIdOf(req), parse(zInks, req.body).ink)),
);

router.get(
	'/ink',
	isAuthenticated,
	answering((req) => listInk(userIdOf(req), parse(zInkPage, req.query))),
);

router.get(
	'/tab',
	isAuthenticated,
	answering((req) => fetchTab(userIdOf(req))),
);

router.get(
	'/:id',
	isAuthenticated,
	answering((req) => fetchLesson(userIdOf(req), parse(zFetch, req.params).id)),
);

export { router as lessonsRouter };
