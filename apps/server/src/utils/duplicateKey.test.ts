import { expect } from 'chai';
import { nullOnDuplicateKey } from './duplicateKey';

const writeError = (code: number, writeErrors?: { code: number }[]) =>
	Object.assign(new Error('write failed'), { code, writeErrors });

describe('nullOnDuplicateKey', () => {
	it('swallows a duplicate key, alone or as every error of a bulk write', () => {
		expect(nullOnDuplicateKey(writeError(11000))).to.equal(null);
		expect(nullOnDuplicateKey(writeError(11000, [{ code: 11000 }, { code: 11000 }]))).to.equal(
			null,
		);
	});

	it('throws any other error, even one behind a duplicate in a bulk write', () => {
		expect(() => nullOnDuplicateKey(writeError(121))).to.throw('write failed');
		expect(() =>
			nullOnDuplicateKey(writeError(11000, [{ code: 11000 }, { code: 121 }])),
		).to.throw('write failed');
	});
});
