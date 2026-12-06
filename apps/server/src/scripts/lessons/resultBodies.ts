import { z } from 'zod';
import { LessonResultFields } from '../../models/LessonResult';

const zPass = z
	.object({
		tempo: z.number(),
		clickOn: z.boolean(),
		share: z.number(),
		clean: z.boolean(),
		offMs: z.number().nullable(),
		missedBars: z.array(z.number()),
		covered: z.number(),
		voicing: z.string(),
		playAlong: z.boolean(),
		hands: z.array(z.string()),
	})
	.partial();
const zPartial = z.object({
	pass: zPass,
	bars: z.object({ from: z.number(), to: z.number() }).optional(),
	leftAtBar: z.number().optional(),
});
/** Time that names no kind is from a build that kept only a section playing and a timer running. */
const zTime = z.object({
	seconds: z.number().default(0),
	targetKind: z.string().default('section'),
});

export type Played = z.infer<typeof zPartial>;

const json = (body: string): object => {
	try {
		return Object(JSON.parse(body));
	} catch {
		return {};
	}
};

/**
 * One time through, from a `pass` result. A pass through the whole section is the pass itself; bars on
 * repeat and a run he left hold it under `pass`, with `bars` and `leftAtBar` beside it.
 */
export const playedOf = ({ body }: LessonResultFields): Played => {
	const partial = zPartial.safeParse(json(body));
	if (partial.success) return partial.data;
	const whole = zPass.safeParse(json(body));
	return { pass: whole.success ? whole.data : {} };
};

export const timeOf = ({ body }: LessonResultFields) => {
	const time = zTime.safeParse(json(body));
	return time.success ? time.data : zTime.parse({});
};
