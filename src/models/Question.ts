import mongoose, { Schema, Document } from 'mongoose'

// Q&A: an employee asks, an admin answers. Other employees only see it once
// answered, and never if the admin replied privately.
export interface IQuestion extends Document {
  userId: mongoose.Types.ObjectId
  text: string
  project: string // project name at the time of asking ("Others" if none fits)
  anonymous: boolean // hide the asker's name from other employees (admins always see it)
  images: mongoose.Types.ObjectId[] // QuestionImage ids
  answer?: string
  answeredAt?: Date
  answeredBy?: mongoose.Types.ObjectId
  isPrivate: boolean // answer visible only to the asker
  createdAt: Date
}

const QuestionSchema = new Schema<IQuestion>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  text: { type: String, required: true },
  project: { type: String, default: 'Others' },
  anonymous: { type: Boolean, default: false },
  images: { type: [{ type: Schema.Types.ObjectId, ref: 'QuestionImage' }], default: [] },
  answer: String,
  answeredAt: Date,
  answeredBy: { type: Schema.Types.ObjectId, ref: 'User' },
  isPrivate: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } })

QuestionSchema.index({ answeredAt: -1 })

export const Question = mongoose.models.Question || mongoose.model<IQuestion>('Question', QuestionSchema)

// Images live in their own collection so question lists stay small
export interface IQuestionImage extends Document {
  questionId: mongoose.Types.ObjectId
  data: Buffer
  contentType: string
}

const QuestionImageSchema = new Schema<IQuestionImage>({
  questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true, index: true },
  data: { type: Buffer, required: true },
  contentType: { type: String, required: true },
})

export const QuestionImage = mongoose.models.QuestionImage || mongoose.model<IQuestionImage>('QuestionImage', QuestionImageSchema)
