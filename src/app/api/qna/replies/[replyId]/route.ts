import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { QuestionImage, QuestionReply } from '@/models/Question'
import { isId } from '@/lib/validate'

// Delete a reply: its author, or an admin
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ replyId: string }> }) {
  let user
  try { user = await requireUser() } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const { replyId } = await params
  if (!isId(replyId)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await connectDB()
  const r = await QuestionReply.findById(replyId, { userId: 1 }).lean()
  if (!r || (user.role !== 'admin' && String(r.userId) !== user.id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await Promise.all([QuestionReply.deleteOne({ _id: replyId }), QuestionImage.deleteMany({ replyId })])
  return NextResponse.json({ ok: true })
}
