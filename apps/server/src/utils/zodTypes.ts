import { z } from 'zod';

/** An id made up by a client: letters, digits and hyphens. */
export const zId = z.string().regex(/^[A-Za-z0-9-]{1,100}$/);
export const zInstant = z.string().datetime({ offset: true }).pipe(z.coerce.date());
