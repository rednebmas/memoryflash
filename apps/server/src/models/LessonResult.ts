import { Document, model, Schema, Types } from 'mongoose';

export const RESULT_KINDS = ['pass', 'time'] as const;

export type LessonResultFields = {
	id: string;
	kind: (typeof RESULT_KINDS)[number];
	lessonId: string;
	targetId: string;
	at: Date;
	device: string;
	body: string;
};

export type LessonResultDoc = Document<Types.ObjectId> &
	Omit<LessonResultFields, 'id'> & {
		userId: Types.ObjectId;
		resultId: string;
	};

const lessonResultSchema = new Schema<LessonResultDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true },
		resultId: { type: String, required: true },
		kind: { type: String, enum: RESULT_KINDS, required: true },
		lessonId: { type: String, required: true },
		targetId: { type: String, required: true },
		at: { type: Date, required: true },
		device: { type: String, default: '' },
		body: { type: String, default: '' },
	},
	{ timestamps: true },
);

lessonResultSchema.index({ userId: 1, resultId: 1 }, { unique: true });
lessonResultSchema.index({ userId: 1, _id: 1 });

export const LessonResult = model<LessonResultDoc>('LessonResult', lessonResultSchema);
