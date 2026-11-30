import { expect } from 'chai';
import { bleClock } from './bleClock';

describe('bleClock', () => {
	it('keeps time across the 8.192 second wrap of the keyboard clock', () => {
		const clock = bleClock();
		expect(clock.place([8000], 0)).to.deep.equal([0]);
		expect(clock.place([308], 500)).to.deep.equal([500]);
		expect(clock.place([116], 16692)).to.deep.equal([16692]);
	});

	it('gives notes delivered late in one batch the spacing they were played with', () => {
		const clock = bleClock();
		clock.place([1000], 100);
		clock.place([1050], 150);
		expect(clock.place([1100, 1150], 400)).to.deep.equal([200, 250]);
	});

	it('never places a message after the moment its packet was received', () => {
		const clock = bleClock();
		clock.place([1000], 100);
		expect(clock.place([1050], 120)).to.deep.equal([120]);
		expect(clock.place([1060], 160)).to.deep.equal([130]);
	});

	it('forgets a delivery delay once it is more than 30 seconds old', () => {
		const clock = bleClock();
		clock.place([200], 0);
		expect(clock.place([7332], 40000)).to.deep.equal([40000]);
	});

	it('uses receive times for a keyboard whose clock never changes', () => {
		const clock = bleClock();
		const times = [100, 130, 400].map((receivedMs) => clock.place([0], receivedMs)[0]);
		expect(times).to.deep.equal([100, 130, 400]);
	});

	it('starts over after a reset', () => {
		const clock = bleClock();
		clock.place([1000], 100);
		clock.place([1050], 150);
		clock.reset();
		expect(clock.place([5000, 5010], 9000)).to.deep.equal([8990, 9000]);
	});
});
