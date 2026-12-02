import type mongoose from 'mongoose'
import { QuestionReply } from '@/models/Question'
import { User } from '@/models/User'
import { QNA_MAX_IMAGES, QNA_MAX_IMAGE_BYTES, sniffImage, type ReplyItem } from '@/lib/qna'

// Images attached to a question or reply form (already shrunk in the browser)
export async function readImages(form: FormData): Promise<{ ok: true; images: { data: Buffer; contentType: string }[] } | { ok: false; error: string }> {
  const files = form.getAll('images').filter((f): f is File => f instanceof File && f.size > 0)
  if (files.length > QNA_MAX_IMAGES) return { ok: false, error: `Up to ${QNA_MAX_IMAGES} images` }
  const images: { data: Buffer; contentType: string }[] = []
  for (const f of files) {
    if (f.size > QNA_MAX_IMAGE_BYTES) return { ok: false, error: 'An image is too large' }
    const data = Buffer.from(await f.arrayBuffer())
    const contentType = sniffImage(data)
    if (!contentType) return { ok: false, error: 'Only photos and screenshots (JPG, PNG, WebP, GIF) can be attached' }
    images.push({ data, contentType })
  }
  return { ok: true, images }
}

// Reply threads for these questions, with names as this viewer may see them
export async function loadReplies(questionIds: (string | mongoose.Types.ObjectId)[], viewer: { id: string; isAdmin: boolean }) {
  const docs = await QuestionReply.find({ questionId: { $in: questionIds } }).sort({ createdAt: 1 }).lean()
  const ids = [...new Set(docs.map(d => String(d.userId)))]
  const names = Object.fromEntries(
    (await User.find({ _id: { $in: ids } }, { name: 1 }).lean()).map(u => [String(u._id), u.name as string]),
  )
  const byQuestion: Record<string, ReplyItem[]> = {}
  for (const d of docs) {
    const mine = String(d.userId) === viewer.id
    const realName = names[String(d.userId)] ?? 'Former employee'
    const author = d.byAdmin
      ? (viewer.isAdmin ? realName : 'Admin')
      : mine ? 'You'
        : viewer.isAdmin ? realName
          : d.anonymous ? 'An employee' : realName
    ;(byQuestion[String(d.questionId)] ??= []).push({
      id: String(d._id),
      text: d.text,
      images: (d.images ?? []).map(String),
      author,
      byAdmin: !!d.byAdmin,
      anonymous: !!d.anonymous,
      mine,
      isNew: viewer.isAdmin && !d.seenByAdmin,
      createdAt: d.createdAt.toISOString(),
    })
  }
  return byQuestion
}
