import { Request, Router } from 'express';
import { z } from 'zod';
import { User } from 'MemoryFlashCore/src/types/User';
import { Err, isAuthenticated } from '../middleware';
import { enrollDevice, listBatches, resetSync, uploadBatch } from '../services/practiceSyncService';

const zCount = z.coerce.number().int().min(0);
const zEnroll = z.object({
	deviceId: z.string().min(1).max(200),
	deviceName: z.string().max(200),
});
const zListBatches = z.object({ generation: zCount, after: zCount, device: zCount });
const zUploadBatch = z.object({
	generation: z.number().int(),
	device: z.number().int(),
	payload: z.string().min(1),
});

const userIdOf = (req: Request) => (req.user as User)._id.toString();

const parse = <T>(schema: z.ZodType<T>, input: object): T => {
	const result = schema.safeParse(input);
	if (!result.success) throw new Err('invalid request', 400, { errors: result.error.flatten() });
	return result.data;
};

const router = Router();

router.post('/enroll', isAuthenticated, async (req, res, next) => {
	try {
		res.json(await enrollDevice(userIdOf(req), parse(zEnroll, req.body)));
	} catch (error) {
		next(error);
	}
});

router.get('/batches', isAuthenticated, async (req, res, next) => {
	try {
		res.json(await listBatches(userIdOf(req), parse(zListBatches, req.query)));
	} catch (error) {
		next(error);
	}
});

router.post('/batches', isAuthenticated, async (req, res, next) => {
	try {
		res.json(await uploadBatch(userIdOf(req), parse(zUploadBatch, req.body)));
	} catch (error) {
		next(error);
	}
});

router.post('/reset', isAuthenticated, async (req, res, next) => {
	try {
		res.json(await resetSync(userIdOf(req)));
	} catch (error) {
		next(error);
	}
});

export { router as practiceSyncRouter };
