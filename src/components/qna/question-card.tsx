import { Lock, MessageCircleReply, Clock, EyeOff, FolderOpen } from 'lucide-react'
import type { QnaItem } from '@/lib/qna'

// e.g. "27 Nov 2026, 3:45 pm" in India time
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
})

export function QnaImages({ ids }: { ids: string[] }) {
  if (!ids.length) return null
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {ids.map(id => (
        <a key={id} href={`/api/qna/image/${id}`} target="_blank" rel="noopener" className="block rounded-lg border border-zinc-200 bg-white p-1 shadow-sm transition-shadow hover:shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked image */}
          <img src={`/api/qna/image/${id}`} alt="Attached image" loading="lazy" className="h-24 w-auto max-w-[10rem] rounded-md object-cover" />
        </a>
      ))}
    </div>
  )
}

// One question with its answer (if any). `actions` = buttons on the right; `children` = admin reply form
export function QuestionCard({ q, actions, children, showRealName }: {
  q: QnaItem
  actions?: React.ReactNode
  children?: React.ReactNode
  showRealName?: boolean // admin view: asker is always the real name
}) {
  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 font-medium text-red-900"><FolderOpen className="h-3 w-3" /> {q.project}</span>
          <span className="font-semibold text-zinc-800">{q.asker}</span>
          {q.anonymous && (showRealName || q.mine) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-600"><EyeOff className="h-3 w-3" /> Anonymous to others</span>
          )}
          <span>· {when(q.createdAt)}</span>
          {!q.answer && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700"><Clock className="h-3 w-3" /> Waiting for reply</span>
          )}
          {q.answer && q.isPrivate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-600"><Lock className="h-3 w-3" /> Private reply</span>
          )}
        </div>
        {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
      </div>

      <p className="mt-2 whitespace-pre-line text-[0.95rem] font-medium leading-relaxed text-zinc-900">{q.text}</p>
      <QnaImages ids={q.images} />

      {q.answer && (
        <div className="mt-4 rounded-xl border-l-4 border-red-800 bg-red-50/40 px-4 py-3">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-red-900">
            <MessageCircleReply className="h-3.5 w-3.5" /> Answer
            {q.answeredAt && <span className="font-normal normal-case tracking-normal text-zinc-500">· {when(q.answeredAt)}</span>}
          </p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-800">{q.answer}</p>
        </div>
      )}
      {children}
    </article>
  )
}
