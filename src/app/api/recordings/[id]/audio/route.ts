import { NextRequest, NextResponse } from 'next/server'
import { get } from '@vercel/blob'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording } from '@/models/Recording'
import { isId } from '@/lib/validate'

export const maxDuration = 300

const fail = (status: number) => new NextResponse(null, { status, headers: { 'Cache-Control': 'no-store' } })

// Streams a private recording to any logged-in user. Supports Range requests so
// the player can seek and phones can play long calls.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireUser() } catch { return fail(401) }
  const { id } = await params
  if (!isId(id)) return fail(404)

  await connectDB()
  const r = await Recording.findById(id, { blobUrl: 1, contentType: 1 }).lean()
  if (!r) return fail(404)

  const range = req.headers.get('range')
  let blob
  try {
    blob = await get(r.blobUrl, { access: 'private', headers: range ? { range } : undefined })
  } catch (err) {
    console.error('Recording fetch failed', err)
    return fail(502)
  }
  if (!blob?.stream) return fail(404)

  const upstream = blob.headers
  const headers = new Headers({
    'Content-Type': r.contentType || blob.blob.contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'Content-Disposition': 'inline',
  })
  for (const h of ['content-length', 'content-range', 'etag', 'last-modified']) {
    const v = upstream.get(h)
    if (v) headers.set(h, v)
  }
  return new NextResponse(blob.stream, { status: upstream.get('content-range') ? 206 : 200, headers })
}
