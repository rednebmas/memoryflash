import { Document, model, Schema, Types } from 'mongoose';

export type PracticeSyncBatchDoc = Document & {
	userId: Types.ObjectId;
	generation: number;
	seq: number;
	device: number;
	payload: Buffer;
	bytes: number;
};

const practiceSyncBatchSchema = new Schema<PracticeSyncBatchDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true },
		generation: { type: Number, required: true },
		seq: { type: Number, required: true },
		device: { type: Number, required: true },
		payload: { type: Buffer, required: true },
		bytes: { type: Number, required: true },
	},
	{ timestamps: true },
);

practiceSyncBatchSchema.index({ userId: 1, generation: 1, seq: 1 }, { unique: true });

export const PracticeSyncBatch = model<PracticeSyncBatchDoc>(
	'PracticeSyncBatch',
	practiceSyncBatchSchema,
);
