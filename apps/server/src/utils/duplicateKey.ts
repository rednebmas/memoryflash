const DUPLICATE_KEY = 11000;

export const nullOnDuplicateKey = (error: Error & { code?: number }) => {
	if (error.code !== DUPLICATE_KEY) throw error;
	return null;
};
