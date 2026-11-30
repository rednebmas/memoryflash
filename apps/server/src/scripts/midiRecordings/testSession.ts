const TICKS_PER_MS = 24_000;
const START_HOST = 1_000_000;
const START = Date.parse('2026-11-29T20:00:00.000Z');
const HEADER = {
	app: '2.1 (10)',
	appState: 'active',
	device: "Sam's iPad",
	format: '1',
	link: 'MD-BT01',
	session: '5B0C1A2E-0000-4000-8000-000000000001',
	ticksDenom: '3',
	ticksNumer: '125',
};

const stamp = (ms: number) => ({
	host: START_HOST + ms * TICKS_PER_MS,
	wall: new Date(START + ms).toISOString(),
});

export const marker = (ms: number, name: string, info?: Record<string, string>) =>
	JSON.stringify({ ...stamp(ms), marker: name, ...(info ? { info } : {}) });

export const midi = (ms: number, transport: 'ble' | 'coremidi', source: string, bytes: string) =>
	JSON.stringify({ ...stamp(ms), source, transport, bytes });

export const sessionStarted = (ms = 0) => marker(ms, 'sessionStarted', HEADER);

/** A short session from two keyboards, with the last line cut off mid-write. */
export const SESSION_LOG = [
	sessionStarted(),
	midi(1000, 'coremidi', 'Nord Stage 4', '903c64903e64'),
	midi(1500, 'coremidi', 'Nord Stage 4', '803c00'),
	midi(2000, 'ble', 'MD-BT01', '8080904064'),
	marker(2500, 'enteredBackground'),
	marker(2600, 'bluetoothLinkDisconnected', { name: 'MD-BT01' }),
	midi(3000, 'ble', 'MD-BT01', '87e8804000'),
	'{"bytes":"8080',
].join('\n');
