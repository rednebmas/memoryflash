const emailsIn = (list: string) =>
	list
		.split(',')
		.map((email) => email.trim().toLowerCase())
		.filter(Boolean);

/** Whether a comma-separated list of addresses names this one, ignoring case. */
export const listsEmail = (list: string, email: string) =>
	emailsIn(list).includes(email.trim().toLowerCase());
