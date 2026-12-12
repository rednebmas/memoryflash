import { expect } from 'chai';
import { setupDBConnectionForTesting } from '../config/test-setup';
import { Lesson } from '../models/Lesson';
import { LessonInk } from '../models/LessonInk';
import { LessonResult } from '../models/LessonResult';
import { bundleFrom } from '../services/lessonBundle';
import { storeLesson } from '../services/lessonService';
import { storeTab } from '../services/lessonTabService';
import { LessonTab } from '../models/LessonTab';
import { lessonFiles, passResult } from '../services/testLesson';
import { appLinksRouter } from './appLinksRouter';
import { lessonsRouter } from './lessonsRouter';
import { serveRouter, silenceErrorLog, testUser } from './testRoutes';

type Sent = { id: string; at: string; body: string };
type Ink = { lessonId: string; page: number; drawing?: string; changedAt: string; device?: string };
type Answer = {
	lessons?: { id: string; pages: number; hash: string }[];
	files?: { path: string; data: string }[];
	results?: Sent[];
	ink?: Ink[];
	ids?: string[];
	cursor?: string;
	title?: string;
	msg?: string;
	tab?: { format: number; generatedAt: string };
};

const SAM = testUser('sam@example.com');
const OTHER = testUser('other@example.com');
const BUNDLE = bundleFrom(lessonFiles());
const sent = (id: string): Sent => ({ ...passResult(id), at: '2026-11-29T22:05:00.000-08:00' });
const ink = (page: number, changedAt = '2026-11-29T22:05:00.000-08:00'): Ink => ({
	lessonId: '2026-11-29',
	page,
	drawing: 'd3Jk',
	changedAt,
	device: "Sam's iPad",
});
const inUtc = (sent: Ink): Ink => ({ ...sent, changedAt: new Date(sent.changedAt).toISOString() });

describe('lessonsRouter', () => {
	setupDBConnectionForTesting();
	silenceErrorLog();
	const { server, call, request } = serveRouter<Answer>('/lessons', lessonsRouter, [SAM, OTHER]);
	const links = serveRouter<object>('', appLinksRouter, []);

	before(() =>
		Promise.all([Lesson.init(), LessonResult.init(), LessonInk.init(), LessonTab.init()]),
	);
	beforeEach(() => storeLesson(String(SAM._id), BUNDLE));
	after(() => [server, links.server].forEach((one) => one.close()));

	it('serves the signed-in user’s own Lessons tab feed, and 404 with none', async () => {
		await storeTab(
			String(SAM._id),
			JSON.stringify({ format: 1, generatedAt: '2026-12-12T19:30:00Z' }),
		);
		const mine = await call(SAM, 'GET', '/tab');
		expect([mine.status, mine.body.tab]).to.deep.equal([
			200,
			{ format: 1, generatedAt: '2026-12-12T19:30:00Z' },
		]);
		expect((await call(OTHER, 'GET', '/tab')).status).to.equal(404);
	});

	it('lists and fetches the signed-in user’s own lessons', async () => {
		const list = await call(SAM, 'GET');
		expect(list.status).to.equal(200);
		expect(list.body.lessons?.map(({ id, pages, hash }) => [id, pages, hash])).to.deep.equal([
			['2026-11-29', 2, BUNDLE.hash],
		]);
		const fetched = await call(SAM, 'GET', '/2026-11-29');
		expect([fetched.status, fetched.body.title]).to.deep.equal([200, 'Slip note on I, IV, V']);
		expect(fetched.body.files?.map(({ path }) => path)).to.deep.equal(
			BUNDLE.files.map((f) => f.path),
		);
		expect(fetched.body.files?.[1].data).to.equal(BUNDLE.files[1].data.toString('base64'));
	});

	it('shows another user none of them, and answers 404 for a lesson that is not theirs', async () => {
		expect((await call(OTHER, 'GET')).body).to.deep.equal({ lessons: [] });
		expect(await call(OTHER, 'GET', '/2026-11-29')).to.deep.equal({
			status: 404,
			body: { msg: 'lesson not found' },
		});
		expect((await call(SAM, 'GET', '/2026-12-25')).status).to.equal(404);
		expect((await call(SAM, 'GET', '/not%20an%20id')).status).to.equal(400);
	});

	it('stores results once and pages through them with the cursor', async () => {
		const upload = { results: [sent('p-1'), sent('p-2')] };
		expect(await call(SAM, 'POST', '/results', upload)).to.deep.equal({
			status: 200,
			body: { ids: ['p-1', 'p-2'] },
		});
		const again = { results: [{ ...sent('p-2'), body: '{}' }, sent('p-3')] };
		expect((await call(SAM, 'POST', '/results', again)).body.ids).to.deep.equal(['p-2', 'p-3']);
		const first = await call(SAM, 'GET', '/results?limit=2');
		expect(first.body.results).to.deep.equal(
			['p-1', 'p-2'].map((id) => ({ ...sent(id), at: '2026-11-30T06:05:00.000Z' })),
		);
		const rest = await call(SAM, 'GET', `/results?after=${first.body.cursor}`);
		expect(rest.body.results?.map(({ id }) => id)).to.deep.equal(['p-3']);
		const none = await call(SAM, 'GET', `/results?after=${rest.body.cursor}`);
		expect(none.body).to.deep.equal({ results: [], cursor: rest.body.cursor });
		expect((await call(OTHER, 'GET', '/results?after=')).body).to.deep.equal({
			results: [],
			cursor: '',
		});
	});

	it('stores a partial pass as it stores any pass, with its body untouched', async () => {
		const pass = { tempo: 70, clickOn: true, share: 0.41, clean: false, missedBars: [7, 8] };
		const body = JSON.stringify({ pass, bars: { from: 1, to: 16 }, leftAtBar: 9 });
		const upload = { results: [{ ...sent('l-1'), body }] };
		expect((await call(SAM, 'POST', '/results', upload)).status).to.equal(200);
		const stored = (await call(SAM, 'GET', '/results')).body.results;
		expect(stored?.map((result) => result.body)).to.deep.equal([body]);
	});

	it('refuses results it cannot file', async () => {
		const refused = async (results: object[]) =>
			(await call(SAM, 'POST', '/results', { results })).status;
		expect(await refused([])).to.equal(400);
		expect(await refused([{ ...sent('p-1'), kind: 'guess' }])).to.equal(400);
		expect(await refused([{ ...sent('p-1'), at: 'last night' }])).to.equal(400);
		expect(await refused([{ ...sent('p-1'), body: 'x'.repeat(4001) }])).to.equal(400);
		const tooMany = Array.from({ length: 501 }, (_, i) => ({ ...sent(`p-${i}`), body: '' }));
		expect(await refused(tooMany)).to.equal(400);
		expect((await call(SAM, 'GET', '/results?after=nonsense')).status).to.equal(400);
		expect(await LessonResult.countDocuments({})).to.equal(0);
	});

	it('keeps the newest ink of each page and pages through it with the cursor', async () => {
		const name = ({ lessonId, page, changedAt }: Ink) => ({ lessonId, page, changedAt });
		const upload = { ink: [ink(1), ink(2)] };
		expect(await call(SAM, 'POST', '/ink', upload)).to.deep.equal({
			status: 200,
			body: { ink: upload.ink.map(inUtc).map(name) },
		});
		const first = await call(SAM, 'GET', '/ink?limit=1');
		expect(first.body.ink).to.deep.equal([inUtc(ink(1))]);
		const newer = { ...ink(1, '2026-11-29T22:06:00.000-08:00'), drawing: '' };
		await call(SAM, 'POST', '/ink', { ink: [newer, ink(2, '2026-11-29T22:00:00.000-08:00')] });
		const rest = await call(SAM, 'GET', `/ink?after=${first.body.cursor}`);
		expect(rest.body.ink).to.deep.equal([inUtc(ink(2)), inUtc(newer)]);
		const none = await call(SAM, 'GET', `/ink?after=${rest.body.cursor}`);
		expect(none.body).to.deep.equal({ ink: [], cursor: rest.body.cursor });
		expect((await call(OTHER, 'GET', '/ink?after=')).body).to.deep.equal({
			ink: [],
			cursor: '',
		});
	});

	it('refuses ink it cannot file', async () => {
		const refused = async (sent: object[]) =>
			(await call(SAM, 'POST', '/ink', { ink: sent })).status;
		expect(await refused([])).to.equal(400);
		expect(await refused([{ ...ink(0) }])).to.equal(400);
		expect(await refused([{ ...ink(1000) }])).to.equal(400);
		expect(await refused([{ ...ink(1), changedAt: '2026-11-29T22:05:00' }])).to.equal(400);
		expect(await refused([{ ...ink(1), lessonId: '' }])).to.equal(400);
		expect(await refused(Array.from({ length: 21 }, (_, i) => ink(i + 1)))).to.equal(400);
		expect((await call(SAM, 'GET', '/ink?limit=201')).status).to.equal(400);
		expect((await call(SAM, 'GET', '/ink?after=nonsense')).status).to.equal(400);
		expect(await LessonInk.countDocuments({})).to.equal(0);
	});

	it('answers 401 to every data route when signed out', async () => {
		expect((await call(undefined, 'GET')).status).to.equal(401);
		expect((await call(undefined, 'GET', '/2026-11-29')).status).to.equal(401);
		expect((await call(undefined, 'GET', '/results')).status).to.equal(401);
		expect((await call(undefined, 'GET', '/ink')).status).to.equal(401);
		expect((await call(undefined, 'POST', '/ink', { ink: [ink(1)] })).status).to.equal(401);
		expect(
			(await call(undefined, 'POST', '/results', { results: [sent('p-1')] })).status,
		).to.equal(401);
	});

	it('sends a lesson link to the app, signed in or not, and only for a date', async () => {
		const page = await request(undefined, 'GET', '/open/2026-11-29');
		expect([page.status, page.headers.get('content-type')]).to.deep.equal([
			200,
			'text/html; charset=utf-8',
		]);
		const html = await page.text();
		expect(html).to.contain("location.replace('miditrainer://lesson/2026-11-29')");
		expect(html).to.contain(
			'<a href="miditrainer://lesson/2026-11-29">Open in MIDI Trainer</a>',
		);
		expect((await request(undefined, 'GET', '/open/tonight')).status).to.equal(404);
		expect((await request(undefined, 'GET', '/open/2026-11-29%3Cscript%3E')).status).to.equal(
			404,
		);
	});

	it('tells iOS that MIDI Trainer opens lesson links', async () => {
		const answer = await links.request(
			undefined,
			'GET',
			'/.well-known/apple-app-site-association',
		);
		expect([answer.status, answer.redirected]).to.deep.equal([200, false]);
		expect(answer.headers.get('content-type')).to.contain('application/json');
		expect(await answer.json()).to.deep.equal({
			applinks: {
				details: [
					{
						appIDs: ['2VJY2AJVXJ.com.sambender.TheMIDITrainer'],
						components: [{ '/': '/lessons/open/*' }],
					},
				],
			},
		});
	});
});
