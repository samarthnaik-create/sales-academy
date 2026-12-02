export const dynamic = 'force-dynamic'

import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question, QuestionReply } from '@/models/Question'
import { User } from '@/models/User'
import { Project } from '@/models/Project'
import type { QnaItem } from '@/lib/qna'
import { loadReplies } from '@/lib/qna-server'
import { PageHeader, bandButtonGhost } from '@/components/ui/page-header'
import { QnaAdmin } from '@/components/admin/qna-admin'
import Link from 'next/link'
import { FolderOpen } from 'lucide-react'

export default async function AdminQnaPage() {
  const admin = await requireAdmin()
  await connectDB()

  const [docs, projectDocs] = await Promise.all([
    Question.find().sort({ createdAt: -1 }).limit(500).lean(),
    Project.find({}, { name: 1 }).sort({ name: 1 }).lean(),
  ])
  const projects = projectDocs.map(p => ({ id: String(p._id), name: p.name as string }))
  const names = Object.fromEntries(
    (await User.find({ _id: { $in: [...new Set(docs.map(d => String(d.userId)))] } }, { name: 1 }).lean())
      .map(u => [String(u._id), u.name as string]),
  )

  const replies = await loadReplies(docs.filter(d => d.answer).map(d => d._id), { id: admin.id, isAdmin: true })
  // Opening Q&A counts as seeing new replies (they stay highlighted on this visit)
  await QuestionReply.updateMany({ seenByAdmin: false }, { $set: { seenByAdmin: true } })

  const items: QnaItem[] = docs.map(d => ({
    id: String(d._id),
    text: d.text,
    project: d.project || 'Others',
    images: (d.images ?? []).map(String),
    asker: names[String(d.userId)] ?? 'Removed employee',
    mine: false,
    anonymous: !!d.anonymous,
    answer: d.answer || null,
    answeredAt: d.answeredAt ? d.answeredAt.toISOString() : null,
    isPrivate: !!d.isPrivate,
    createdAt: d.createdAt.toISOString(),
    replies: replies[String(d._id)] ?? [],
  }))
  const waiting = items.filter(q => !q.answer).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Q&A"
        subtitle={waiting
          ? `${waiting} question${waiting === 1 ? '' : 's'} waiting for your reply. Employees see a question only after you answer it.`
          : 'All caught up. Employees see a question only after you answer it.'}
        actions={<Link href="/admin/projects" className={bandButtonGhost}><FolderOpen className="h-4 w-4" /> Projects ({projects.length})</Link>}
      />
      <QnaAdmin items={items} projects={projects.map(p => p.name)} />
    </div>
  )
}
