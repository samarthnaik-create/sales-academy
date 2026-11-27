import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording } from '@/models/Recording'
import { parseRecordingFields, parseUploadedBlob } from '@/lib/recording-input'

// Saves a recording after its audio has been uploaded to Vercel Blob
export async function POST(req: NextRequest) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const body = await req.json().catch(() => ({}))

  await connectDB()
  const fields = await parseRecordingFields(body)
  if (!fields.ok) return NextResponse.json({ error: fields.error }, { status: 400 })
  const audio = parseUploadedBlob(body)
  if (!audio.ok) return NextResponse.json({ error: audio.error }, { status: 400 })

  const r = await Recording.create({ ...fields.value, ...audio.value })
  return NextResponse.json({ id: String(r._id) })
}
