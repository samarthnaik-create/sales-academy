import mongoose, { Schema, Document } from 'mongoose'

// Example call recordings uploaded by an admin: good calls ("do") and bad ones ("dont"),
// each with a note on what was said. The audio lives in Vercel Blob (private).
export interface IRecording extends Document {
  title: string
  kind: 'do' | 'dont'
  project: string
  note: string // HTML from the rich text editor (admin-written)
  blobUrl: string
  contentType: string
  size: number
  durationSec?: number
  createdAt: Date
}

const RecordingSchema = new Schema<IRecording>({
  title: { type: String, required: true },
  kind: { type: String, enum: ['do', 'dont'], required: true, index: true },
  project: { type: String, default: 'Others' },
  note: { type: String, default: '' },
  blobUrl: { type: String, required: true },
  contentType: { type: String, required: true },
  size: { type: Number, default: 0 },
  durationSec: Number,
}, { timestamps: { createdAt: true, updatedAt: false } })

export const Recording = mongoose.models.Recording || mongoose.model<IRecording>('Recording', RecordingSchema)

// One row per employee per recording they listened to (most of the way through)
export interface IRecordingListen extends Document {
  userId: mongoose.Types.ObjectId
  recordingId: mongoose.Types.ObjectId
  listenedAt: Date
}

const RecordingListenSchema = new Schema<IRecordingListen>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  recordingId: { type: Schema.Types.ObjectId, ref: 'Recording', required: true, index: true },
  listenedAt: { type: Date, default: Date.now },
})
RecordingListenSchema.index({ userId: 1, recordingId: 1 }, { unique: true })

export const RecordingListen = mongoose.models.RecordingListen || mongoose.model<IRecordingListen>('RecordingListen', RecordingListenSchema)
