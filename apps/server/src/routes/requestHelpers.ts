import { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { User } from 'MemoryFlashCore/src/types/User';
import { Err } from '../middleware';

export const userOf = (req: Request) => req.user as User;
export const userIdOf = (req: Request) => userOf(req)._id.toString();

export const parse = <T, Input>(schema: z.ZodType<T, z.ZodTypeDef, Input>, input: object): T => {
	const result = schema.safeParse(input);
	if (!result.success) throw new Err('invalid request', 400, { errors: result.error.flatten() });
	return result.data;
};

/** A JSON route: answers with what the work returns, and hands whatever it throws to the error handler. */
export const answering =
	(work: (req: Request) => object | Promise<object>): RequestHandler =>
	async (req, res, next) => {
		try {
			res.json(await work(req));
		} catch (error) {
			next(error);
		}
	};
