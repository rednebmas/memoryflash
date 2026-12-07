import { Document, model, Schema, Types } from 'mongoose';

export type LessonFile = { path: string; data: Buffer };

export type LessonFields = {
	lessonId: string;
	date: string;
	title: string;
	minutes: number;
	pages: number;
	hash: string;
};

export type LessonDoc = Document &
	LessonFields & {
		userId: Types.ObjectId;
		files: LessonFile[];
		createdAt: Date;
		updatedAt: Date;
	};

const lessonSchema = new Schema<LessonDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true },
		lessonId: { type: String, required: true },
		date: { type: String, required: true },
		title: { type: String, required: true },
		minutes: { type: Number, required: true },
		pages: { type: Number, required: true },
		hash: { type: String, required: true },
		files: [
			{
				_id: false,
				path: { type: String, required: true },
				data: { type: Buffer, required: true },
			},
		],
	},
	{ timestamps: true },
);

lessonSchema.index({ userId: 1, lessonId: 1 }, { unique: true });

export const Lesson = model<LessonDoc>('Lesson', lessonSchema);
