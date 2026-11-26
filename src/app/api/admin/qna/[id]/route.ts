import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question } from '@/models/Question'
import { isId, str } from '@/lib/validate'
import { QNA_MAX_TEXT } from '@/lib/qna'

// Admin replies to (or edits the reply to) a question
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let admin
  try { admin = await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await req.json().catch(() => ({}))
  const answer = str(body.answer, QNA_MAX_TEXT)
  if (!answer) return NextResponse.json({ error: 'Please write a reply' }, { status: 400 })
  const isPrivate = body.isPrivate === true

  await connectDB()
  const q = await Question.findById(id, { answeredAt: 1 }).lean()
  if (!q) return NextResponse.json({ error: 'This question was deleted' }, { status: 404 })
  await Question.updateOne({ _id: id }, {
    $set: { answer, isPrivate, answeredBy: admin.id, answeredAt: q.answeredAt ?? new Date() },
  })
  return NextResponse.json({ ok: true })
}
