import type mongoose from 'mongoose'

export const QNA_MAX_IMAGES = 3
export const QNA_MAX_IMAGE_BYTES = 1_500_000 // after in-browser compression
export const QNA_MAX_TEXT = 3000
export const QNA_MAX_PENDING = 10 // unanswered questions one employee may have open
export const OTHERS_PROJECT = 'Others' // always offered, after the admin's projects

// The image's real type, from its first bytes (never trust the browser's label)
export function sniffImage(buf: Buffer): string | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  if (buf.length > 6 && ['GIF87a', 'GIF89a'].includes(buf.subarray(0, 6).toString('ascii'))) return 'image/gif'
  return null
}

// Mongo filter: questions an employee may see (their own, or answered publicly)
export function visibleTo(userId: string | mongoose.Types.ObjectId) {
  return { $or: [{ userId }, { answer: { $exists: true, $ne: '' }, isPrivate: false }] }
}

export interface QnaItem {
  id: string
  text: string
  project: string
  images: string[]
  asker: string // display name as the viewer should see it
  mine: boolean
  anonymous: boolean
  answer: string | null
  answeredAt: string | null
  isPrivate: boolean
  createdAt: string
  replies: ReplyItem[]
}

// A follow-up in a question's thread
export interface ReplyItem {
  id: string
  text: string
  images: string[]
  author: string // display name as the viewer should see it
  byAdmin: boolean
  anonymous: boolean
  mine: boolean
  isNew: boolean // admin view: not seen yet
  createdAt: string
}

export const QNA_MAX_REPLIES_PER_HOUR = 30

// Project filter options: the admin's list, any older names still on questions, then Others
export function projectOptions(projects: string[], items: { project: string }[]) {
  const extra = items.map(q => q.project).filter(p => p !== OTHERS_PROJECT && !projects.includes(p))
  return [...projects, ...[...new Set(extra)].sort(), OTHERS_PROJECT]
}
