import { NextRequest, NextResponse } from 'next/server'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { requireAdmin } from '@/lib/auth'
import { RECORDING_MAX_BYTES, RECORDING_PREFIX, blobConfigured } from '@/lib/recordings'

// Gives the admin's browser a short-lived permission to upload one audio file
// straight to Vercel Blob (large files never pass through our server).
export async function POST(req: NextRequest) {
  if (!blobConfigured()) return NextResponse.json({ error: 'Recording storage is not set up yet' }, { status: 503 })
  const body = (await req.json()) as HandleUploadBody

  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname) => {
        await requireAdmin() // throws for anyone else
        if (!pathname.startsWith(RECORDING_PREFIX)) throw new Error('Invalid upload path')
        return {
          allowedContentTypes: ['audio/*'],
          maximumSizeInBytes: RECORDING_MAX_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 30 * 60_000,
        }
      },
    })
    return NextResponse.json(result)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upload refused'
    const status = msg === 'Unauthorized' || msg === 'Forbidden' ? 403 : 400
    return NextResponse.json({ error: status === 403 ? 'Forbidden' : msg }, { status })
  }
}
