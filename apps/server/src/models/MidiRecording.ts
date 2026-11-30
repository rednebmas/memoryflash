import { Document, model, Schema, Types } from 'mongoose';

export type MidiRecordingMeta = {
	sessionId: string;
	deviceName: string;
	startedAt: Date;
	endedAt: Date;
	eventCount: number;
	bytes: number;
};

export type MidiRecordingDoc = Document &
	MidiRecordingMeta & {
		userId: Types.ObjectId;
		log: Buffer;
	};

const midiRecordingSchema = new Schema<MidiRecordingDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true },
		sessionId: { type: String, required: true },
		deviceName: { type: String, default: '' },
		startedAt: { type: Date, required: true },
		endedAt: { type: Date, required: true },
		eventCount: { type: Number, required: true },
		bytes: { type: Number, required: true },
		log: { type: Buffer, required: true },
	},
	{ timestamps: true },
);

midiRecordingSchema.index({ userId: 1, sessionId: 1 }, { unique: true });
midiRecordingSchema.index({ userId: 1, startedAt: 1 });

export const MidiRecording = model<MidiRecordingDoc>('MidiRecording', midiRecordingSchema);
