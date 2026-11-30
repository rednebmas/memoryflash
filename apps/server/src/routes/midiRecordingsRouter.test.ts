import { expect } from 'chai';
import express from 'express';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { Types } from 'mongoose';
import 'passport';
import { deflateRawSync } from 'zlib';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { customErrorHandler } from '../middleware';
import { MidiRecording } from '../models/MidiRecording';
import { DEFAULT_RECORDING_EMAILS, mayRecord } from '../services/midiRecordingPermission';
import { midiRecordingsRouter } from './midiRecordingsRouter';

type TestUser = { _id: Types.ObjectId; email: string };
type Answer = {
	mayRecord?: boolean;
	sessionId?: string;
	msg?: string;
	log?: string;
	recordings?: { sessionId: string }[];
};

const LOG = '{"host":1000,"marker":"sessionStarted","wall":"2026-11-29T20:00:00.000Z"}\n';
const REFUSAL = { msg: 'MIDI recording is not available for this account' };
const ALLOWED: TestUser = { _id: new Types.ObjectId(), email: 'allowed@example.com' };
const OTHER: TestUser = { _id: new Types.ObjectId(), email: 'other@example.com' };
const USERS = [ALLOWED, OTHER];
const UPLOAD = {
	sessionId: 'AAAA-1',
	deviceName: "Sam's iPad",
	startedAt: '2026-11-29T20:00:00.000Z',
	endedAt: '2026-11-29T20:10:00.000Z',
	eventCount: 12,
	log: deflateRawSync(Buffer.from(LOG)).toString('base64'),
};

const signedInAs = (): express.RequestHandler => (req, res, next) => {
	const user = USERS.find(({ email }) => email === req.header('x-test-user'));
	req.user = user as typeof req.user;
	req.isAuthenticated = (() => Boolean(req.user)) as typeof req.isAuthenticated;
	next();
};

const testApp = () =>
	express()
		.use(express.json())
		.use(signedInAs())
		.use('/midi-recordings', midiRecordingsRouter)
		.use(customErrorHandler);

describe('midiRecordingsRouter', () => {
	setupDBConnectionForTesting();
	let server: Server;
	let configured: string | undefined;
	const quiet = { error: console.error, trace: console.trace };

	const call = async (user: TestUser | undefined, method: string, path = '', body?: object) => {
		const { port } = server.address() as AddressInfo;
		const response = await fetch(`http://127.0.0.1:${port}/midi-recordings${path}`, {
			method,
			headers: { 'Content-Type': 'application/json', 'x-test-user': user?.email ?? '' },
			body: body && JSON.stringify(body),
		});
		return { status: response.status, body: (await response.json()) as Answer };
	};

	before(async () => {
		await MidiRecording.init();
		server = testApp().listen(0);
		console.error = console.trace = () => undefined;
	});

	after(() => {
		Object.assign(console, quiet);
		server.close();
	});

	beforeEach(() => {
		configured = process.env.MIDI_RECORDING_EMAILS;
		process.env.MIDI_RECORDING_EMAILS = 'Someone@Example.com, Allowed@Example.com';
	});

	afterEach(() => {
		if (configured === undefined) delete process.env.MIDI_RECORDING_EMAILS;
		else process.env.MIDI_RECORDING_EMAILS = configured;
	});

	it('tells any signed-in user whether their account may record', async () => {
		expect(await call(ALLOWED, 'GET', '/permission')).to.deep.equal({
			status: 200,
			body: { mayRecord: true },
		});
		expect(await call(OTHER, 'GET', '/permission')).to.deep.equal({
			status: 200,
			body: { mayRecord: false },
		});
		expect((await call(undefined, 'GET', '/permission')).status).to.equal(401);
	});

	it('lets an allowed account upload, list and fetch as before', async () => {
		expect(await call(ALLOWED, 'POST', '', UPLOAD)).to.deep.equal({
			status: 200,
			body: { sessionId: 'AAAA-1' },
		});
		const list = await call(ALLOWED, 'GET');
		expect(list.status).to.equal(200);
		expect(list.body.recordings?.map((r) => r.sessionId)).to.deep.equal(['AAAA-1']);
		const fetched = await call(ALLOWED, 'GET', '/AAAA-1');
		expect([fetched.status, fetched.body.log]).to.deep.equal([200, UPLOAD.log]);
	});

	it('refuses every other account with 403 and stores nothing for it', async () => {
		await call(ALLOWED, 'POST', '', UPLOAD);
		const refused = { status: 403, body: REFUSAL };
		expect(await call(OTHER, 'POST', '', UPLOAD)).to.deep.equal(refused);
		expect(await call(OTHER, 'GET')).to.deep.equal(refused);
		expect(await call(OTHER, 'GET', '/AAAA-1')).to.deep.equal(refused);
		expect(await MidiRecording.countDocuments({ userId: OTHER._id })).to.equal(0);
		expect(await MidiRecording.countDocuments({})).to.equal(1);
	});

	it('answers 401 to every route when signed out', async () => {
		expect((await call(undefined, 'POST', '', UPLOAD)).status).to.equal(401);
		expect((await call(undefined, 'GET')).status).to.equal(401);
		expect((await call(undefined, 'GET', '/AAAA-1')).status).to.equal(401);
	});

	it('allows only sam@riker.tech when no list is configured', async () => {
		delete process.env.MIDI_RECORDING_EMAILS;
		expect(DEFAULT_RECORDING_EMAILS).to.equal('sam@riker.tech');
		expect(mayRecord('sam@riker.tech')).to.equal(true);
		expect(mayRecord(' Sam@Riker.Tech ')).to.equal(true);
		expect(mayRecord('allowed@example.com')).to.equal(false);
		expect(mayRecord('sam@riker.tech.example.com')).to.equal(false);
		expect((await call(ALLOWED, 'GET', '/permission')).body).to.deep.equal({
			mayRecord: false,
		});
		process.env.MIDI_RECORDING_EMAILS = '';
		expect(mayRecord('sam@riker.tech')).to.equal(true);
	});

	it('replaces the default with the accounts named in MIDI_RECORDING_EMAILS', () => {
		expect(mayRecord('ALLOWED@example.com')).to.equal(true);
		expect(mayRecord('someone@example.com')).to.equal(true);
		expect(mayRecord('sam@riker.tech')).to.equal(false);
	});
});
