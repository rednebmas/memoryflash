import express, { Router } from 'express';
import { AddressInfo } from 'net';
import { Types } from 'mongoose';
import 'passport';
import { customErrorHandler } from '../middleware';

export type TestUser = { _id: Types.ObjectId; email: string };

export const testUser = (email: string): TestUser => ({ _id: new Types.ObjectId(), email });

const signedInAs =
	(users: TestUser[]): express.RequestHandler =>
	(req, res, next) => {
		const user = users.find(({ email }) => email === req.header('x-test-user'));
		req.user = user as typeof req.user;
		req.isAuthenticated = (() => Boolean(req.user)) as typeof req.isAuthenticated;
		next();
	};

/** Keeps the error handler's logging out of the test output. */
export const silenceErrorLog = () => {
	const loud = { error: console.error, trace: console.trace };
	before(() => {
		console.error = console.trace = () => undefined;
	});
	after(() => {
		Object.assign(console, loud);
	});
};

/** Serves one router to a test, signed in as whichever user a call names, or signed out. */
export const serveRouter = <Body>(path: string, router: Router, users: TestUser[]) => {
	const app = express().use(express.json()).use(signedInAs(users)).use(path, router);
	const server = app.use(customErrorHandler).listen(0);
	const request = (user: TestUser | undefined, method: string, route = '', body?: object) => {
		const { port } = server.address() as AddressInfo;
		return fetch(`http://127.0.0.1:${port}${path}${route}`, {
			method,
			headers: { 'Content-Type': 'application/json', 'x-test-user': user?.email ?? '' },
			body: body && JSON.stringify(body),
		});
	};
	const call = async (...args: Parameters<typeof request>) => {
		const response = await request(...args);
		return { status: response.status, body: (await response.json()) as Body };
	};
	return { server, request, call };
};
