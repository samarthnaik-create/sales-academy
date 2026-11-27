export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { CheckCircle2, XCircle, ChevronRight } from 'lucide-react'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording, RecordingListen } from '@/models/Recording'
import { RECORDING_KINDS, type RecordingKind } from '@/lib/recordings'
import { PageHeader } from '@/components/ui/page-header'

const STYLE: Record<RecordingKind, { icon: typeof CheckCircle2; iconClass: string; ring: string }> = {
  do: { icon: CheckCircle2, iconClass: 'bg-green-50 text-green-700', ring: 'hover:border-green-300' },
  dont: { icon: XCircle, iconClass: 'bg-red-50 text-red-800', ring: 'hover:border-red-300' },
}

export default async function RecordingsPage() {
  const user = await requireUser()
  await connectDB()
  const [all, listened] = await Promise.all([
    Recording.find({}, { kind: 1 }).lean(),
    RecordingListen.find({ userId: user.id }, { recordingId: 1 }).lean(),
  ])
  const heard = new Set(listened.map(l => String(l.recordingId)))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Call recordings"
        title="Recordings"
        subtitle="Listen to real calls with notes from your admin: what works, and what to avoid."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(RECORDING_KINDS) as RecordingKind[]).map(kind => {
          const items = all.filter(r => r.kind === kind)
          const fresh = items.filter(r => !heard.has(String(r._id))).length
          const { icon: Icon, iconClass, ring } = STYLE[kind]
          return (
            <Link
              key={kind}
              href={`/recordings/${kind}`}
              className={`group flex flex-col rounded-2xl border border-zinc-200 bg-white p-6 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:shadow-md ${ring}`}
            >
              <span className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${iconClass}`}>
                <Icon className="h-6 w-6" />
              </span>
              <h2 className="font-brand text-lg font-bold text-zinc-900">{RECORDING_KINDS[kind].title}</h2>
              <p className="mt-1 flex-1 text-sm text-zinc-500">{RECORDING_KINDS[kind].blurb}</p>
              <div className="mt-5 flex items-center justify-between text-sm">
                <span className="text-zinc-600">
                  {items.length} recording{items.length === 1 ? '' : 's'}
                  {fresh > 0 && <span className="ml-2 rounded-full bg-red-800 px-2 py-0.5 text-xs font-medium text-white">{fresh} new</span>}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-red-800">
                  Open <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
