import mongoose, { Schema, Document } from 'mongoose'

// Project names employees pick from when asking a Q&A question (admin-managed).
// "Others" is built in and never stored here.
export interface IProject extends Document {
  name: string
  key: string // lowercased name, keeps names unique regardless of case
}

const ProjectSchema = new Schema<IProject>({
  name: { type: String, required: true },
  key: { type: String, required: true, unique: true },
}, { timestamps: { createdAt: true, updatedAt: false } })

export const Project = mongoose.models.Project || mongoose.model<IProject>('Project', ProjectSchema)
