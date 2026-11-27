export type RecordingKind = 'do' | 'dont'

export const RECORDING_KINDS: Record<RecordingKind, { title: string; short: string; blurb: string }> = {
  do: {
    title: 'What to do on a call',
    short: 'What to do',
    blurb: 'Good calls to learn from: how to open, pitch, handle questions and close.',
  },
  dont: {
    title: 'What not to do on a call',
    short: 'What not to do',
    blurb: 'Mistakes to avoid, with notes on what went wrong and what to say instead.',
  },
}

export const isRecordingKind = (v: unknown): v is RecordingKind => v === 'do' || v === 'dont'

export const RECORDING_MAX_BYTES = 100 * 1024 * 1024 // 100 MB
export const RECORDING_PREFIX = 'recordings/'
export const LISTENED_FRACTION = 0.9 // counts as listened once 90% has been played

// Recording storage (Vercel Blob) is connected: the store's token is set
export const blobConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN)

export interface RecordingItem {
  id: string
  title: string
  kind: RecordingKind
  project: string
  note: string
  durationSec: number | null
  createdAt: string
  listened: boolean
}

export function formatDuration(sec: number | null | undefined) {
  if (!sec || !isFinite(sec)) return ''
  const s = Math.round(sec)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
