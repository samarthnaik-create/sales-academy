import { str } from '@/lib/validate'
import { Project } from '@/models/Project'
import { OTHERS_PROJECT } from '@/lib/qna'
import { isRecordingKind, RECORDING_MAX_BYTES, RECORDING_PREFIX, type RecordingKind } from '@/lib/recordings'

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

// Title, section, project and note from the admin form (call after connectDB)
export async function parseRecordingFields(body: Record<string, unknown>): Promise<Result<{ title: string; kind: RecordingKind; project: string; note: string }>> {
  const title = str(body.title, 200)
  if (!title) return { ok: false, error: 'Please give the recording a title' }
  if (!isRecordingKind(body.kind)) return { ok: false, error: 'Choose "What to do" or "What not to do"' }
  const note = str(body.note, 200_000) ?? ''

  let project = OTHERS_PROJECT
  const p = str(body.project, 80)
  if (p && p.toLowerCase() !== OTHERS_PROJECT.toLowerCase()) {
    const found = await Project.findOne({ key: p.toLowerCase() }, { name: 1 }).lean()
    if (!found) return { ok: false, error: 'That project is no longer in the list' }
    project = found.name
  }
  return { ok: true, value: { title, kind: body.kind, project, note } }
}

// Blob store hosts look like <storeid>.private.blob.vercel-storage.com
export function isOurBlobUrl(url: string) {
  try {
    const u = new URL(url)
    const emulator = process.env.VERCEL_BLOB_API_URL // local stand-in used by tests
    const ours = (u.protocol === 'https:' && u.hostname.endsWith('.blob.vercel-storage.com'))
      || (!!emulator && u.origin === new URL(emulator).origin)
    return ours && u.pathname.slice(1).startsWith(RECORDING_PREFIX)
  } catch {
    return false
  }
}

// The audio file the browser just uploaded
export function parseUploadedBlob(body: Record<string, unknown>): Result<{ blobUrl: string; contentType: string; size: number; durationSec?: number }> {
  const blobUrl = str(body.blobUrl, 1000)
  if (!blobUrl || !isOurBlobUrl(blobUrl)) return { ok: false, error: 'Please upload the audio file' }
  const contentType = str(body.contentType, 100) ?? ''
  if (!contentType.startsWith('audio/')) return { ok: false, error: 'Only audio files can be uploaded' }
  const size = typeof body.size === 'number' && body.size > 0 && body.size <= RECORDING_MAX_BYTES ? Math.round(body.size) : 0
  const d = body.durationSec
  const durationSec = typeof d === 'number' && isFinite(d) && d > 0 && d < 24 * 3600 ? Math.round(d) : undefined
  return { ok: true, value: { blobUrl, contentType, size, durationSec } }
}
