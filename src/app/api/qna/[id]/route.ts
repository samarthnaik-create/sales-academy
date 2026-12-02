import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question, QuestionImage, QuestionReply } from '@/models/Question'
import { isId } from '@/lib/validate'

// Delete a question: the asker while it is still unanswered, or an admin any time
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user
  try { user = await requireUser() } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await connectDB()
  const q = await Question.findById(id).lean()
  if (!q) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const isAdmin = user.role === 'admin'
  if (!isAdmin) {
    if (String(q.userId) !== user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (q.answer) return NextResponse.json({ error: 'Answered questions can only be removed by an admin' }, { status: 403 })
  }
  await Promise.all([Question.deleteOne({ _id: id }), QuestionImage.deleteMany({ questionId: id }), QuestionReply.deleteMany({ questionId: id })])
  return NextResponse.json({ ok: true })
}
