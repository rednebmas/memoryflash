import { inflateRawSync } from 'zlib';
import { Err } from '../middleware';
import { MidiRecording, MidiRecordingMeta } from '../models/MidiRecording';
import { decodeBase64 } from '../utils/base64';
import { nullOnDuplicateKey } from '../utils/duplicateKey';

export const MAX_LOG_CHARS = 6_000_000;
export const MAX_LOG_BYTES = 16_000_000;
const DEFAULT_PAGE = 500;
const META_FIELDS = 'sessionId deviceName startedAt endedAt eventCount bytes';

export type RecordingUpload = Omit<MidiRecordingMeta, 'bytes'> & { log: string };
export type RecordingQuery = { since?: Date; limit?: number };

export const inflateLog = (log: Buffer) => {
	try {
		return inflateRawSync(log, { maxOutputLength: MAX_LOG_BYTES });
	} catch {
		throw new Err('log must be raw DEFLATE of at most 16 MB', 400);
	}
};

const metaOf = (recording: MidiRecordingMeta): MidiRecordingMeta => ({
	sessionId: recording.sessionId,
	deviceName: recording.deviceName,
	startedAt: recording.startedAt,
	endedAt: recording.endedAt,
	eventCount: recording.eventCount,
	bytes: recording.bytes,
});

export const uploadRecording = async (userId: string, upload: RecordingUpload) => {
	const log = decodeBase64(upload.log, 'log', MAX_LOG_CHARS);
	const bytes = inflateLog(log).length;
	await MidiRecording.create({ ...metaOf({ ...upload, bytes }), userId, log }).catch(
		nullOnDuplicateKey,
	);
	return { sessionId: upload.sessionId };
};

export const listRecordings = async (userId: string, { since, limit }: RecordingQuery = {}) => {
	const recordings = await MidiRecording.find({
		userId,
		...(since ? { startedAt: { $gte: since } } : {}),
	})
		.sort({ startedAt: 1 })
		.limit(limit ?? DEFAULT_PAGE)
		.select(META_FIELDS)
		.lean();
	return { recordings: recordings.map(metaOf) };
};

export const fetchRecording = async (userId: string, sessionId: string) => {
	const recording = await MidiRecording.findOne({ userId, sessionId }).lean();
	if (!recording) throw new Err('recording not found', 404);
	return { ...metaOf(recording), log: recording.log.toString('base64') };
};
