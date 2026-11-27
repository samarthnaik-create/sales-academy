'use client'
import { useRef } from 'react'
import { CheckCircle2, FolderOpen, Clock } from 'lucide-react'
import { formatDuration, LISTENED_FRACTION, type RecordingItem } from '@/lib/recordings'

// Same look as lesson content
export const noteClass = 'text-[15px] leading-7 text-zinc-700 [&_a]:text-red-800 [&_a]:underline [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-900 [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:font-semibold [&_h3]:text-zinc-900 [&_img]:my-4 [&_img]:block [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-zinc-200 [&_img]:bg-white [&_img]:p-2 [&_img]:shadow-sm [&_li]:pl-1 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_p]:mb-3 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_strong]:text-zinc-900 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6'

const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export function RecordingCard({ r, onListened, actions, footer }: {
  r: RecordingItem
  onListened?: (id: string) => void // employee view: report once most of it has played
  actions?: React.ReactNode
  footer?: React.ReactNode
}) {
  const reported = useRef(r.listened)

  function progress(e: React.SyntheticEvent<HTMLAudioElement>) {
    const a = e.currentTarget
    if (reported.current || !onListened || !a.duration || !isFinite(a.duration)) return
    if (a.ended || a.currentTime / a.duration >= LISTENED_FRACTION) {
      reported.current = true
      onListened(r.id)
    }
  }

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 font-medium text-red-900"><FolderOpen className="h-3 w-3" /> {r.project}</span>
            {r.durationSec && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {formatDuration(r.durationSec)}</span>}
            <span>· {when(r.createdAt)}</span>
            {onListened && r.listened && (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 font-medium text-green-700"><CheckCircle2 className="h-3 w-3" /> Listened</span>
            )}
            {onListened && !r.listened && <span className="rounded-full bg-red-800 px-2 py-0.5 font-medium text-white">New</span>}
          </div>
          <h3 className="font-semibold text-zinc-900">{r.title}</h3>
        </div>
        {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
      </div>

      <audio
        controls
        preload="metadata"
        controlsList="nodownload"
        src={`/api/recordings/${r.id}/audio`}
        onTimeUpdate={progress}
        onEnded={progress}
        className="mt-4 w-full"
      >
        Your browser cannot play this recording.
      </audio>

      {r.note && (
        <div className="mt-4 rounded-xl border border-zinc-100 bg-zinc-50/70 px-4 py-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">Notes</p>
          <div className={noteClass} dangerouslySetInnerHTML={{ __html: r.note }} />
        </div>
      )}
      {footer}
    </article>
  )
}
