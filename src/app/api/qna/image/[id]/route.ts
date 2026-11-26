import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question, QuestionImage } from '@/models/Question'
import { isId } from '@/lib/validate'

// Serves a Q&A image to whoever may see its question
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user
  try { user = await requireUser() } catch { return new NextResponse(null, { status: 401 }) }
  const { id } = await params
  if (!isId(id)) return new NextResponse(null, { status: 404 })

  await connectDB()
  const img = await QuestionImage.findById(id).lean()
  if (!img) return new NextResponse(null, { status: 404 })
  const q = await Question.findById(img.questionId, { userId: 1, answer: 1, isPrivate: 1 }).lean()
  const allowed = !!q && (user.role === 'admin' || String(q.userId) === user.id || (!!q.answer && !q.isPrivate))
  if (!allowed) return new NextResponse(null, { status: 404 })

  // lean() gives a BSON Binary (bytes in .buffer) rather than a Node Buffer
  const raw = img.data as unknown
  const bytes = raw instanceof Uint8Array ? raw : (raw as { buffer: Uint8Array }).buffer
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': img.contentType,
      'Cache-Control': 'private, max-age=86400',
      'Content-Disposition': 'inline',
    },
  })
}
