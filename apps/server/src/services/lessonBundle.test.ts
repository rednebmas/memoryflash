import { expect } from 'chai';
import { Err } from '../middleware';
import { LessonFile } from '../models/Lesson';
import { bundleFrom, hashFiles, MAX_BUNDLE_BYTES, pdfsNamedIn } from './lessonBundle';
import { file, lessonFiles, lessonJson, SCRIPT } from './testLesson';

const refusal = (files: LessonFile[]) => {
	try {
		bundleFrom(files);
		return undefined;
	} catch (error) {
		return error as Err;
	}
};

const without = (path: string) => lessonFiles().filter((one) => one.path !== path);
const voiced = lessonJson({
	sections: [
		{
			id: 'score-1',
			verifier: { id: 'written-notes', script: null },
			voicings: [{ name: 'Triads' }, { name: '3rd and 5th', pdf: 'voicing-2.pdf' }],
		},
	],
});

describe('lessonBundle', () => {
	it('names what the server stores about a bundle, with its files sorted by path', () => {
		const bundle = bundleFrom(lessonFiles());
		expect({ ...bundle, files: bundle.files.map(({ path }) => path) }).to.deep.equal({
			lessonId: '2026-11-29',
			date: '2026-11-29',
			title: 'Slip note on I, IV, V',
			minutes: 20,
			pages: 2,
			hash: hashFiles(bundle.files),
			files: ['lesson.json', 'lesson.pdf', SCRIPT],
		});
	});

	it('gives the same hash whatever order the files come in, and another when a file changes', () => {
		const { hash } = bundleFrom(lessonFiles());
		expect(hash).to.match(/^[0-9a-f]{64}$/);
		expect(bundleFrom(lessonFiles().reverse()).hash).to.equal(hash);
		expect(bundleFrom(lessonFiles({ title: 'Another name' })).hash).to.not.equal(hash);
		const moved = [file('lesson.pd', 'f%PDF-1.4 a lesson'), ...without('lesson.pdf')];
		expect(hashFiles(moved)).to.not.equal(hashFiles(lessonFiles()));
	});

	it('refuses a bundle with no lesson.json, or one that is not version 1 JSON', () => {
		expect(refusal(without('lesson.json'))?.msg).to.equal('lesson.json is missing');
		const broken = [file('lesson.json', '{ nope'), ...without('lesson.json')];
		expect(refusal(broken)?.msg).to.equal('lesson.json is not JSON');
		expect(refusal(lessonFiles({ version: 2 }))?.msg).to.contain('lesson.json: version');
	});

	it('refuses a lesson.json that lacks its id, date, title or pages', () => {
		for (const field of ['id', 'date', 'title', 'pages']) {
			expect(refusal(lessonFiles({ [field]: undefined }))?.msg).to.contain(
				`lesson.json: ${field}`,
			);
		}
		expect(refusal(lessonFiles({ pages: [] }))?.msg).to.contain('lesson.json: pages');
		expect(refusal(lessonFiles({ id: 'not an id' }))?.msg).to.contain('lesson.json: id');
	});

	it('refuses a bundle that lacks the PDF or a verifier script its lesson.json names', () => {
		expect(refusal(without('lesson.pdf'))?.msg).to.equal(
			'lesson.json names lesson.pdf, which is not in the bundle',
		);
		expect(refusal(without(SCRIPT))?.msg).to.equal(
			`lesson.json names ${SCRIPT}, which is not in the bundle`,
		);
		expect(refusal(lessonFiles({ pdf: '../secret.pdf' }))?.msg).to.contain('lesson.json: pdf');
	});

	it('refuses a file outside the bundle and a bundle over 12 MB', () => {
		const outside = refusal([...lessonFiles(), file('../outside.js', 'x')]);
		expect(outside?.msg).to.equal('../outside.js is not a path a bundle may hold');
		const heavy = refusal([
			...lessonFiles(),
			file('verifiers/big.js', 'x'.repeat(MAX_BUNDLE_BYTES)),
		]);
		expect([heavy?.msg, heavy?.httpStatus]).to.deep.equal(['the bundle is over 12 MB', 413]);
	});

	it('reads the PDF names out of a lesson.json, or none from one it cannot read', () => {
		expect(pdfsNamedIn(Buffer.from(JSON.stringify(lessonJson())))).to.deep.equal([
			'lesson.pdf',
		]);
		expect(pdfsNamedIn(Buffer.from(JSON.stringify(voiced)))).to.deep.equal([
			'lesson.pdf',
			'voicing-2.pdf',
		]);
		expect(pdfsNamedIn(Buffer.from('{ nope'))).to.deep.equal([]);
		expect(pdfsNamedIn(Buffer.from('{"pdf":"/etc/passwd"}'))).to.deep.equal([]);
	});

	it('refuses a bundle that lacks the PDF of a voicing its lesson.json names', () => {
		expect(refusal(lessonFiles(voiced))?.msg).to.equal(
			'lesson.json names voicing-2.pdf, which is not in the bundle',
		);
		const files = [...lessonFiles(voiced), file('voicing-2.pdf', '%PDF-1.4 thirds')];
		expect(bundleFrom(files).files.map(({ path }) => path)).to.include('voicing-2.pdf');
	});
});
