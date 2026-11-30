import { Request } from 'express';
import { z } from 'zod';
import { User } from 'MemoryFlashCore/src/types/User';
import { Err } from '../middleware';

export const userIdOf = (req: Request) => (req.user as User)._id.toString();

export const parse = <T, Input>(schema: z.ZodType<T, z.ZodTypeDef, Input>, input: object): T => {
	const result = schema.safeParse(input);
	if (!result.success) throw new Err('invalid request', 400, { errors: result.error.flatten() });
	return result.data;
};
