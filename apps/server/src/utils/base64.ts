import { Err } from '../middleware';

export const decodeBase64 = (text: string, name: string, maxChars: number) => {
	if (text.length > maxChars) throw new Err(`${name} too large`, 413);
	const decoded = Buffer.from(text, 'base64');
	if (decoded.toString('base64') !== text) throw new Err(`${name} must be base64`, 400);
	return decoded;
};
