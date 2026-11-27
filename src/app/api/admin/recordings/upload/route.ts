import { NextRequest, NextResponse } from 'next/server'
import { handleUpload, handleUploadPresigned, type HandleUploadBody, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { issueSignedToken } from '@vercel/blob'
import { requireAdmin } from '@/lib/auth'
import { RECORDING_MAX_BYTES, RECORDING_PREFIX, blobConfigured } from '@/lib/recordings'

const limits = () => ({
  allowedContentTypes: ['audio/*'],
  maximumSizeInBytes: RECORDING_MAX_BYTES,
  validUntil: Date.now() + 30 * 60_000,
})

async function check(pathname: string) {
  await requireAdmin() // throws for anyone else
  if (!pathname.startsWith(RECORDING_PREFIX) || pathname.includes('..')) throw new Error('Invalid upload path')
}

// Gives the admin's browser short-lived permission to upload one audio file
// straight to Vercel Blob (large files never pass through our server).
// Two store setups exist:
//  - BLOB_READ_WRITE_TOKEN (older stores): a client token  -> upload()
//  - BLOB_STORE_ID + Vercel OIDC (newer stores): a presigned URL -> uploadPresigned()
export async function POST(req: NextRequest) {
  // Admins only (no upload-completed callbacks are used, so every caller is a browser with a session)
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  if (!blobConfigured()) return NextResponse.json({ error: 'Recording storage is not set up yet' }, { status: 503 })
  const body = await req.json()

  try {
    if (body?.type === 'blob.generate-client-token') {
      const result = await handleUpload({
        request: req,
        body: body as HandleUploadBody,
        onBeforeGenerateToken: async (pathname) => {
          await check(pathname)
          return { ...limits(), addRandomSuffix: true }
        },
      })
      return NextResponse.json(result)
    }
    if (body?.type === 'blob.generate-presigned-url') {
      const result = await handleUploadPresigned({
        request: req,
        body: body as HandleUploadPresignedBody,
        getSignedToken: async (pathname) => {
          await check(pathname)
          const l = limits()
          const token = await issueSignedToken({ pathname, operations: ['put'], ...l }) // only this one file
          return { token, urlOptions: { ...l, addRandomSuffix: true } }
        },
      })
      return NextResponse.json(result)
    }
    return NextResponse.json({ error: 'Unknown request' }, { status: 400 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upload refused'
    if (msg === 'Unauthorized' || msg === 'Forbidden') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    console.error('Recording upload permission failed', err)
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}
