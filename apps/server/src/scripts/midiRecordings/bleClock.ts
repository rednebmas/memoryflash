const WRAP_MS = 8192;
const WINDOW_MS = 30_000;

type Offset = { receivedMs: number; offset: number };
type LastPacket = { keyboardMs: number; receivedMs: number };

const unwrap = (stamps: number[], receivedMs: number, last?: LastPacket) => {
	const expected = last ? last.keyboardMs + (receivedMs - last.receivedMs) : stamps[0];
	let keyboardMs = stamps[0] + WRAP_MS * Math.round((expected - stamps[0]) / WRAP_MS);
	return stamps.map((stamp, index) => {
		if (index > 0) keyboardMs += (stamp - stamps[index - 1] + WRAP_MS) % WRAP_MS;
		return keyboardMs;
	});
};

/**
 * Places BLE-MIDI messages on the session's timeline from the keyboard's own 13-bit millisecond
 * clock. The keyboard clock is mapped onto session time with the smallest delivery delay seen in
 * the last 30 seconds, so a packet that arrives late or batched keeps the spacing it was played
 * with. Until the keyboard's clock has been seen to change (some adapters always send zero),
 * messages stay at the time their packet was received.
 */
export const bleClock = () => {
	let last: LastPacket | undefined;
	let offsets: Offset[] = [];
	let firstStamp: number | undefined;
	let advances = false;

	const reset = () => {
		last = undefined;
		offsets = [];
		firstStamp = undefined;
		advances = false;
	};

	const smallestOffset = (receivedMs: number, offset: number) => {
		offsets = offsets.filter((entry) => entry.receivedMs > receivedMs - WINDOW_MS);
		offsets.push({ receivedMs, offset });
		return Math.min(...offsets.map((entry) => entry.offset));
	};

	const place = (stamps: number[], receivedMs: number): number[] => {
		if (stamps.length === 0) return [];
		firstStamp = firstStamp ?? stamps[0];
		advances = advances || stamps.some((stamp) => stamp !== firstStamp);
		const keyboard = unwrap(stamps, receivedMs, last);
		const latest = keyboard[keyboard.length - 1];
		const offset = smallestOffset(receivedMs, receivedMs - latest);
		last = { keyboardMs: latest, receivedMs };
		if (!advances) return stamps.map(() => receivedMs);
		return keyboard.map((keyboardMs) => Math.min(keyboardMs + offset, receivedMs));
	};

	return { place, reset };
};

export type BleClock = ReturnType<typeof bleClock>;
