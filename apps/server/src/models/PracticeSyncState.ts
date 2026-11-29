import { Document, model, Schema, Types } from 'mongoose';

export type PracticeSyncDevice = { deviceId: string; number: number; name: string };

export type PracticeSyncStateDoc = Document & {
	userId: Types.ObjectId;
	generation: number;
	nextDevice: number;
	devices: PracticeSyncDevice[];
};

const deviceSchema = new Schema<PracticeSyncDevice>(
	{ deviceId: String, number: Number, name: String },
	{ _id: false },
);

const practiceSyncStateSchema = new Schema<PracticeSyncStateDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true, unique: true },
		generation: { type: Number, default: 1 },
		nextDevice: { type: Number, default: 1 },
		devices: { type: [deviceSchema], default: [] },
	},
	{ timestamps: true },
);

export const PracticeSyncState = model<PracticeSyncStateDoc>(
	'PracticeSyncState',
	practiceSyncStateSchema,
);
