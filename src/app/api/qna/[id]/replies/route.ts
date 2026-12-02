import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question, QuestionImage, QuestionReply } from '@/models/Question'
import { isId, str } from '@/lib/validate'
import { QNA_MAX_TEXT, QNA_MAX_REPLIES_PER_HOUR } from '@/lib/qna'
import { readImages } from '@/lib/qna-server'

export const maxDuration = 60

// Post a follow-up in an answered question's thread (multipart: text, anonymous, images[]).
// Anyone who can see the question may reply; it shows straight away.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user
  try { user = await requireUser() } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  let form: FormData
  try { form = await req.formData() } catch { return NextResponse.json({ error: 'Invalid form' }, { status: 400 }) }
  const text = str(form.get('text'), QNA_MAX_TEXT)
  if (!text) return NextResponse.json({ error: 'Please write your reply' }, { status: 400 })
  const isAdmin = user.role === 'admin'
  const anonymous = !isAdmin && form.get('anonymous') === 'true'
  const imgs = await readImages(form)
  if (!imgs.ok) return NextResponse.json({ error: imgs.error }, { status: 400 })

  await connectDB()
  const q = await Question.findById(id, { userId: 1, answer: 1, isPrivate: 1 }).lean()
  const canSee = !!q && (isAdmin || String(q.userId) === user.id || (!!q.answer && !q.isPrivate))
  if (!q || !canSee) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!q.answer) return NextResponse.json({ error: 'You can reply once the admin has answered this question' }, { status: 400 })

  const recent = await QuestionReply.countDocuments({ userId: user.id, createdAt: { $gt: new Date(Date.now() - 3600_000) } })
  if (recent >= QNA_MAX_REPLIES_PER_HOUR) return NextResponse.json({ error: 'You have posted a lot of replies in the last hour. Please try again later.' }, { status: 429 })

  const reply = await QuestionReply.create({ questionId: id, userId: user.id, byAdmin: isAdmin, text, anonymous, seenByAdmin: isAdmin })
  if (imgs.images.length) {
    const saved = await QuestionImage.insertMany(imgs.images.map(i => ({ ...i, questionId: id, replyId: reply._id })))
    await QuestionReply.updateOne({ _id: reply._id }, { $set: { images: saved.map(s => s._id) } })
  }
  return NextResponse.json({ id: String(reply._id) })
}
