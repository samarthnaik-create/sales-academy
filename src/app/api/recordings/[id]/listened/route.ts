import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording, RecordingListen } from '@/models/Recording'
import { isId } from '@/lib/validate'

// Employee played a recording (most of the way): remember it for the admin's tracking
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user
  try { user = await requireUser() } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (user.role !== 'employee') return NextResponse.json({ ok: true }) // admins aren't tracked
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await connectDB()
  if (!(await Recording.exists({ _id: id }))) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await RecordingListen.updateOne(
    { userId: user.id, recordingId: id },
    { $setOnInsert: { listenedAt: new Date() } },
    { upsert: true },
  )
  return NextResponse.json({ ok: true })
}
