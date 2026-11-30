import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { Err, isAuthenticated } from '../middleware';
import { mayRecord } from '../services/midiRecordingPermission';
import { fetchRecording, listRecordings, uploadRecording } from '../services/midiRecordingService';
import { parse, userIdOf, userOf } from './requestHelpers';

const zSessionId = z.string().regex(/^[A-Za-z0-9-]{1,100}$/);
const zInstant = z.string().datetime({ offset: true }).pipe(z.coerce.date());
const zUpload = z.object({
	sessionId: zSessionId,
	deviceName: z.string().max(200),
	startedAt: zInstant,
	endedAt: zInstant,
	eventCount: z.number().int().min(0),
	log: z.string().min(1),
});
const zList = z.object({
	since: zInstant.optional(),
	limit: z.coerce.number().int().min(1).max(1000).optional(),
});
const zFetch = z.object({ sessionId: zSessionId });

const recorder: RequestHandler = (req, res, next) =>
	mayRecord(userOf(req).email)
		? next()
		: next(new Err('MIDI recording is not available for this account', 403));

const router = Router();

router.get('/permission', isAuthenticated, (req, res) => {
	res.json({ mayRecord: mayRecord(userOf(req).email) });
});

router.post('/', isAuthenticated, recorder, async (req, res, next) => {
	try {
		res.json(await uploadRecording(userIdOf(req), parse(zUpload, req.body)));
	} catch (error) {
		next(error);
	}
});

router.get('/', isAuthenticated, recorder, async (req, res, next) => {
	try {
		res.json(await listRecordings(userIdOf(req), parse(zList, req.query)));
	} catch (error) {
		next(error);
	}
});

router.get('/:sessionId', isAuthenticated, recorder, async (req, res, next) => {
	try {
		res.json(await fetchRecording(userIdOf(req), parse(zFetch, req.params).sessionId));
	} catch (error) {
		next(error);
	}
});

export { router as midiRecordingsRouter };
