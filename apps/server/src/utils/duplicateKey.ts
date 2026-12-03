const DUPLICATE_KEY = 11000;

type WriteError = Error & { code?: number; writeErrors?: { code?: number }[] };

/** Swallows a write refused only by a unique index. A bulk write's other errors are thrown, even behind a duplicate. */
export const nullOnDuplicateKey = (error: WriteError) => {
	const codes = error.writeErrors?.length
		? error.writeErrors.map(({ code }) => code)
		: [error.code];
	if (codes.some((code) => code !== DUPLICATE_KEY)) throw error;
	return null;
};
