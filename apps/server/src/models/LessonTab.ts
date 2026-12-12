import { Document, model, Schema, Types } from 'mongoose';

export type LessonTabDoc = Document<Types.ObjectId> & {
	userId: Types.ObjectId;
	feed: string;
	generatedAt: Date;
};

const lessonTabSchema = new Schema<LessonTabDoc>(
	{
		userId: { type: Schema.Types.ObjectId, required: true, unique: true },
		feed: { type: String, required: true },
		generatedAt: { type: Date, required: true },
	},
	{ timestamps: true },
);

export const LessonTab = model<LessonTabDoc>('LessonTab', lessonTabSchema);
