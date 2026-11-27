import { NextRequest, NextResponse } from 'next/server'
import { del } from '@vercel/blob'
import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording, RecordingListen } from '@/models/Recording'
import { isId } from '@/lib/validate'
import { parseRecordingFields, parseUploadedBlob } from '@/lib/recording-input'

async function removeBlob(url: string) {
  try { await del(url) } catch (err) { console.error('Could not delete recording file', err) }
}

// Edit title/section/project/note; optionally replace the audio
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = await req.json().catch(() => ({}))

  await connectDB()
  const existing = await Recording.findById(id, { blobUrl: 1 }).lean()
  if (!existing) return NextResponse.json({ error: 'This recording was deleted' }, { status: 404 })
  const fields = await parseRecordingFields(body)
  if (!fields.ok) return NextResponse.json({ error: fields.error }, { status: 400 })

  let audio = {}
  if (body.blobUrl) {
    const parsed = parseUploadedBlob(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    audio = parsed.value
  }
  await Recording.updateOne({ _id: id }, { $set: { ...fields.value, ...audio } })
  if (body.blobUrl && body.blobUrl !== existing.blobUrl) {
    await Promise.all([removeBlob(existing.blobUrl), RecordingListen.deleteMany({ recordingId: id })])
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await connectDB()
  const r = await Recording.findByIdAndDelete(id).lean()
  if (r) await Promise.all([removeBlob(r.blobUrl), RecordingListen.deleteMany({ recordingId: id })])
  return NextResponse.json({ ok: true })
}
