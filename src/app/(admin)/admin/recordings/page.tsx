export const dynamic = 'force-dynamic'

import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Recording, RecordingListen } from '@/models/Recording'
import { Project } from '@/models/Project'
import { User } from '@/models/User'
import { blobConfigured, blobUploadMode, type RecordingItem } from '@/lib/recordings'
import { PageHeader, bandButtonGhost } from '@/components/ui/page-header'
import { RecordingManager } from '@/components/admin/recording-manager'
import Link from 'next/link'
import { FolderOpen } from 'lucide-react'

export default async function AdminRecordingsPage() {
  await requireAdmin()
  await connectDB()
  const [docs, listens, projectDocs, employees] = await Promise.all([
    Recording.find({}, { blobUrl: 0 }).sort({ createdAt: -1 }).lean(),
    RecordingListen.find({}, { userId: 1, recordingId: 1 }).lean(),
    Project.find({}, { name: 1 }).sort({ name: 1 }).lean(),
    User.find({ role: 'employee' }, { name: 1 }).sort({ name: 1 }).lean(),
  ])

  const items: RecordingItem[] = docs.map(r => ({
    id: String(r._id),
    title: r.title,
    kind: r.kind,
    project: r.project || 'Others',
    note: r.note ?? '',
    durationSec: r.durationSec ?? null,
    createdAt: r.createdAt.toISOString(),
    listened: false,
  }))
  // recording id -> employee ids who listened
  const heardBy: Record<string, string[]> = {}
  for (const l of listens) (heardBy[String(l.recordingId)] ??= []).push(String(l.userId))
  const projects = projectDocs.map(p => ({ id: String(p._id), name: p.name as string }))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recordings"
        subtitle="Example calls for employees: what to do, and what not to do, each with your notes."
        actions={<Link href="/admin/projects" className={bandButtonGhost}><FolderOpen className="h-4 w-4" /> Projects ({projects.length})</Link>}
      />
      <RecordingManager
        items={items}
        heardBy={heardBy}
        employees={employees.map(e => ({ id: String(e._id), name: e.name as string }))}
        projects={projects.map(p => p.name)}
        storageReady={blobConfigured()}
        uploadMode={blobUploadMode()}
      />
    </div>
  )
}
