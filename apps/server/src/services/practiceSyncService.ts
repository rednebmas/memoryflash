import { Err } from '../middleware';
import { PracticeSyncBatch } from '../models/PracticeSyncBatch';
import { PracticeSyncState } from '../models/PracticeSyncState';

export const MAX_PAYLOAD_CHARS = 6_000_000;
export const MAX_PAGE_BYTES = 3_000_000;
const MAX_PAGE_BATCHES = 500;
const MAX_TRIES = 10;
const DUPLICATE_KEY = 11000;

export type EnrollInput = { deviceId: string; deviceName: string };
export type ListBatchesInput = { generation: number; after: number; device: number };
export type UploadBatchInput = { generation: number; device: number; payload: string };

type BatchMeta = { seq: number; device: number; bytes: number };
type BatchScope = { userId: string; generation: number };

const firstResult = async <T>(attempt: () => Promise<T | null>): Promise<T> => {
	for (let tries = 0; tries < MAX_TRIES; tries++) {
		const result = await attempt();
		if (result) return result;
	}
	throw new Err('practice sync is busy, try again', 503);
};

const nullOnDuplicateKey = (error: Error & { code?: number }) => {
	if (error.code !== DUPLICATE_KEY) throw error;
	return null;
};

const ensureState = (userId: string) =>
	PracticeSyncState.findOneAndUpdate({ userId }, {}, { upsert: true, new: true })
		.lean()
		.catch(nullOnDuplicateKey);

const requireState = async ({ userId, generation }: BatchScope) => {
	const state = await PracticeSyncState.findOne({ userId }).lean();
	if (!state || state.generation !== generation) throw new Err('generation changed', 409);
	return state;
};

const headOf = async (scope: BatchScope) => {
	const last = await PracticeSyncBatch.findOne(scope).sort({ seq: -1 }).select('seq').lean();
	return last?.seq ?? 0;
};

const renameDevice = (userId: string, deviceId: string, name: string) =>
	PracticeSyncState.findOneAndUpdate(
		{ userId, 'devices.deviceId': deviceId },
		{ $set: { 'devices.$.name': name } },
		{ new: true },
	).lean();

const addDevice = async (userId: string, deviceId: string, name: string) => {
	const state = await ensureState(userId);
	if (!state) return null;
	const number = state.nextDevice;
	return PracticeSyncState.findOneAndUpdate(
		{ userId, nextDevice: number, 'devices.deviceId': { $ne: deviceId } },
		{ $push: { devices: { deviceId, number, name } }, $inc: { nextDevice: 1 } },
		{ new: true },
	).lean();
};

export const enrollDevice = async (userId: string, input: EnrollInput) => {
	const { deviceId, deviceName } = input;
	const state = await firstResult(
		async () =>
			(await renameDevice(userId, deviceId, deviceName)) ??
			addDevice(userId, deviceId, deviceName),
	);
	return {
		generation: state.generation,
		device: state.devices.find((d) => d.deviceId === deviceId)!.number,
		head: await headOf({ userId, generation: state.generation }),
		devices: state.devices.map(({ number, name }) => ({ number, name })),
	};
};

const decodePayload = (payload: string) => {
	if (payload.length > MAX_PAYLOAD_CHARS) throw new Err('payload too large', 413);
	const decoded = Buffer.from(payload, 'base64');
	if (decoded.toString('base64') !== payload) throw new Err('payload must be base64', 400);
	return decoded;
};

const appendBatch = async (scope: BatchScope, device: number, payload: Buffer) => {
	const seq = (await headOf(scope)) + 1;
	const batch = { ...scope, seq, device, payload, bytes: payload.length };
	return PracticeSyncBatch.create(batch).catch(nullOnDuplicateKey);
};

export const uploadBatch = async (userId: string, input: UploadBatchInput) => {
	const scope = { userId, generation: input.generation };
	const payload = decodePayload(input.payload);
	const state = await requireState(scope);
	if (!state.devices.some((d) => d.number === input.device)) {
		throw new Err('device is not enrolled', 400);
	}
	const { seq } = await firstResult(() => appendBatch(scope, input.device, payload));
	return { seq };
};

const takePage = (metas: BatchMeta[], reader: number) => {
	const page: BatchMeta[] = [];
	let bytes = 0;
	for (const meta of metas) {
		bytes += meta.device === reader ? 0 : meta.bytes;
		if (page.length > 0 && bytes > MAX_PAGE_BYTES) break;
		page.push(meta);
	}
	return page;
};

const payloadsBySeq = async (scope: BatchScope, seqs: number[]) => {
	const rows = await PracticeSyncBatch.find({ ...scope, seq: { $in: seqs } })
		.select('seq payload')
		.lean();
	return new Map(rows.map((row) => [row.seq, row.payload.toString('base64')]));
};

export const listBatches = async (userId: string, input: ListBatchesInput) => {
	const scope = { userId, generation: input.generation };
	const metas = await PracticeSyncBatch.find({ ...scope, seq: { $gt: input.after } })
		.sort({ seq: 1 })
		.limit(MAX_PAGE_BATCHES)
		.select('seq device bytes')
		.lean();
	const page = takePage(metas, input.device);
	const others = page.filter((meta) => meta.device !== input.device);
	const payloads = await payloadsBySeq(
		scope,
		others.map((meta) => meta.seq),
	);
	const head = await headOf(scope);
	// Checked last: a reset racing the reads above has already bumped the generation.
	await requireState(scope);
	return {
		head,
		batches: page.map(({ seq, device }) => ({
			seq,
			device,
			payload: payloads.get(seq) ?? null,
		})),
	};
};

export const resetSync = async (userId: string) => {
	const { generation } = await PracticeSyncState.findOneAndUpdate(
		{ userId },
		{ $inc: { generation: 1 } },
		{ upsert: true, new: true },
	).lean();
	await PracticeSyncBatch.deleteMany({ userId, generation: { $lt: generation } });
	return { generation };
};
