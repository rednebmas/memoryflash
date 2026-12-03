import { Document, model, Schema, Types } from 'mongoose';

export type LessonInkFields = {
	lessonId: string;
	page: number;
	drawing: string;
	changedAt: Date;
	device: string;
};

export type LessonInkDoc = Document<Types.ObjectId> &
	LessonInkFields & {
		userId: Types.ObjectId;
		seq: Types.ObjectId;
	};

const lessonInkSchema = new Schema<LessonInkDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true },
		lessonId: { type: String, required: true },
		page: { type: Number, required: true },
		drawing: { type: String, default: '' },
		changedAt: { type: Date, required: true },
		device: { type: String, default: '' },
		seq: { type: Schema.Types.ObjectId, required: true },
	},
	{ timestamps: true },
);

lessonInkSchema.index({ userId: 1, lessonId: 1, page: 1 }, { unique: true });
lessonInkSchema.index({ userId: 1, seq: 1 });

export const LessonInk = model<LessonInkDoc>('LessonInk', lessonInkSchema);
