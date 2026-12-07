import { expect } from 'chai';
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { bundleFrom } from '../../services/lessonBundle';
import { lessonFiles, lessonJson, SCRIPT } from '../../services/testLesson';
import { refusalLine, storedLine, uploadLine } from './bundleLines';
import { bundleFolders, readBundle } from './readBundle';

describe('lesson bundle folders', () => {
	let root: string;
	const path = (...parts: string[]) => join(root, ...parts);

	const write = (folder: string, name: string, content: string | Buffer) => {
		mkdirSync(dirname(path(folder, name)), { recursive: true });
		writeFileSync(path(folder, name), content);
	};

	const writeBundle = (folder: string, changes: object = {}) => {
		for (const { path: name, data } of lessonFiles(changes)) write(folder, name, data);
		write(folder, 'check-1.png', 'a picture of the map');
	};

	beforeEach(() => {
		root = mkdtempSync(join(tmpdir(), 'lesson-bundles-'));
		writeBundle('bundles/2026-11-29');
		writeBundle('bundles/2026-11-30', { id: '2026-11-30', date: '2026-11-30' });
		write('bundles/notes', 'readme.txt', 'not a bundle');
	});

	it('takes a bundle folder as it is, and the bundles directly inside any other folder', () => {
		const both = ['2026-11-29', '2026-11-30'].map((date) => path('bundles', date));
		expect(bundleFolders([path('bundles')])).to.deep.equal(both);
		expect(bundleFolders([both[1], path('bundles')])).to.deep.equal([both[1], ...both]);
		expect(
			bundleFolders([root, path('missing'), path('bundles/notes/readme.txt')]),
		).to.deep.equal([]);
	});

	it('sends lesson.json, the PDF it names and the verifier scripts, and nothing else', () => {
		write('bundles/2026-11-29', 'verifiers/nested/extra.js', 'function verify() {}');
		const files = readBundle(path('bundles/2026-11-29'));
		expect(files.map((one) => one.path)).to.deep.equal([
			'lesson.json',
			'lesson.pdf',
			SCRIPT,
			'verifiers/nested/extra.js',
		]);
		expect(bundleFrom(files).lessonId).to.equal('2026-11-29');
	});

	it("sends each other voicing's PDF that lesson.json names", () => {
		const voicings = [{ name: 'Triads' }, { name: '3rd and 5th', pdf: 'voicing-2.pdf' }];
		const sections = [
			{ id: 'score-1', verifier: { id: 'written-notes', script: null }, voicings },
		];
		write('bundles/voiced', 'lesson.json', JSON.stringify(lessonJson({ sections })));
		write('bundles/voiced', 'lesson.pdf', '%PDF-1.4 triads');
		write('bundles/voiced', 'voicing-2.pdf', '%PDF-1.4 thirds');
		write('bundles/voiced', 'voicing-3.pdf', '%PDF-1.4 named by nothing');
		const files = readBundle(path('bundles/voiced'));
		expect(files.map((one) => one.path)).to.deep.equal([
			'lesson.json',
			'lesson.pdf',
			'voicing-2.pdf',
		]);
		expect(bundleFrom(files).files).to.have.length(3);
	});

	it('leaves out a PDF that is not there, so the bundle is refused', () => {
		write('bundles/odd', 'lesson.json', JSON.stringify(lessonJson({ pdf: 'other.pdf' })));
		expect(readBundle(path('bundles/odd')).map((one) => one.path)).to.deep.equal([
			'lesson.json',
		]);
		expect(() => bundleFrom(readBundle(path('bundles/odd')))).to.throw();
	});

	it('prints one line for a bundle sent, one refused and one stored', () => {
		const bundle = bundleFrom(readBundle(path('bundles/2026-11-29')));
		expect(uploadLine(bundle, true)).to.equal(
			'   2026-11-29  Slip note on I, IV, V  uploaded  3 files  1 KB',
		);
		expect(uploadLine({ ...bundle, files: bundle.files.slice(0, 1) }, false)).to.equal(
			'   2026-11-29  Slip note on I, IV, V  unchanged  1 file  1 KB',
		);
		expect(refusalLine(path('bundles/odd'), 'lesson.json is missing')).to.equal(
			'   odd  refused: lesson.json is missing',
		);
		const stored = { id: '2026-11-29', title: 'Slip note', pages: 3, hash: 'abcdef0123456789' };
		const times = {
			createdAt: new Date('2026-11-29T21:00:00Z'),
			updatedAt: new Date('2026-11-30T09:00:00Z'),
		};
		expect(storedLine({ ...stored, ...times })).to.equal(
			'   2026-11-29  Slip note  3 pages  abcdef01  added 2026-11-29T21:00:00.000Z  updated 2026-11-30T09:00:00.000Z',
		);
	});
});
