import { renameSync, writeFileSync } from 'fs';

/** Writes a file so that it is never seen half written. */
export const writeWhole = (path: string, content: Buffer) => {
	writeFileSync(`${path}.part`, content);
	renameSync(`${path}.part`, path);
};
