export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording, RecordingListen } from '@/models/Recording'
import { Project } from '@/models/Project'
import { RECORDING_KINDS, isRecordingKind, type RecordingItem } from '@/lib/recordings'
import { PageHeader } from '@/components/ui/page-header'
import { RecordingList } from '@/components/employee/recording-list'

export default async function RecordingKindPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  if (!isRecordingKind(kind)) notFound()
  const user = await requireUser()
  await connectDB()

  const [docs, listened, projectDocs] = await Promise.all([
    Recording.find({ kind }, { blobUrl: 0 }).sort({ createdAt: -1 }).lean(),
    RecordingListen.find({ userId: user.id }, { recordingId: 1 }).lean(),
    Project.find({}, { name: 1 }).sort({ name: 1 }).lean(),
  ])
  const heard = new Set(listened.map(l => String(l.recordingId)))
  const items: RecordingItem[] = docs.map(r => ({
    id: String(r._id),
    title: r.title,
    kind: r.kind,
    project: r.project || 'Others',
    note: r.note ?? '',
    durationSec: r.durationSec ?? null,
    createdAt: r.createdAt.toISOString(),
    listened: heard.has(String(r._id)),
  }))
  const unheard = items.filter(i => !i.listened).length

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        back={{ href: '/recordings', label: 'Recordings' }}
        eyebrow={kind === 'do' ? 'Do this' : 'Avoid this'}
        title={RECORDING_KINDS[kind].title}
        subtitle={items.length
          ? `${items.length} recording${items.length === 1 ? '' : 's'}${unheard ? ` · ${unheard} not listened yet` : ' · all listened'}`
          : RECORDING_KINDS[kind].blurb}
      />
      <RecordingList items={items} projects={projectDocs.map(p => p.name as string)} />
    </div>
  )
}
