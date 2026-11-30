import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { Err, isAuthenticated } from '../middleware';
import { mayRecord } from '../services/midiRecordingPermission';
import { fetchRecording, listRecordings, uploadRecording } from '../services/midiRecordingService';
import { zId, zInstant } from '../utils/zodTypes';
import { answering, parse, userIdOf, userOf } from './requestHelpers';

const zUpload = z.object({
	sessionId: zId,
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
const zFetch = z.object({ sessionId: zId });

const recorder: RequestHandler = (req, res, next) =>
	mayRecord(userOf(req).email)
		? next()
		: next(new Err('MIDI recording is not available for this account', 403));

const router = Router();

router.get(
	'/permission',
	isAuthenticated,
	answering((req) => ({ mayRecord: mayRecord(userOf(req).email) })),
);

router.post(
	'/',
	isAuthenticated,
	recorder,
	answering((req) => uploadRecording(userIdOf(req), parse(zUpload, req.body))),
);

router.get(
	'/',
	isAuthenticated,
	recorder,
	answering((req) => listRecordings(userIdOf(req), parse(zList, req.query))),
);

router.get(
	'/:sessionId',
	isAuthenticated,
	recorder,
	answering((req) => fetchRecording(userIdOf(req), parse(zFetch, req.params).sessionId)),
);

export { router as midiRecordingsRouter };
