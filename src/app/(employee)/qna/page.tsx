export const dynamic = 'force-dynamic'

import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question } from '@/models/Question'
import { User } from '@/models/User'
import { Project } from '@/models/Project'
import { visibleTo, type QnaItem } from '@/lib/qna'
import { loadReplies } from '@/lib/qna-server'
import { QnaBoard } from '@/components/employee/qna-board'

export default async function QnaPage() {
  const user = await requireUser()
  await connectDB()

  const [docs, projectDocs] = await Promise.all([
    Question.find(visibleTo(user.id)).sort({ answeredAt: -1, createdAt: -1 }).limit(300).lean(),
    Project.find({}, { name: 1 }).sort({ name: 1 }).lean(),
  ])
  const askerIds = [...new Set(docs.filter(d => !d.anonymous).map(d => String(d.userId)))]
  const names = Object.fromEntries(
    (await User.find({ _id: { $in: askerIds } }, { name: 1 }).lean()).map(u => [String(u._id), u.name as string]),
  )

  const replies = await loadReplies(docs.filter(d => d.answer).map(d => d._id), { id: user.id, isAdmin: false })

  const items: QnaItem[] = docs.map(d => {
    const mine = String(d.userId) === user.id
    return {
      id: String(d._id),
      text: d.text,
      project: d.project || 'Others',
      images: (d.images ?? []).map(String),
      asker: mine ? 'You' : d.anonymous ? 'An employee' : names[String(d.userId)] ?? 'Former employee',
      mine,
      anonymous: !!d.anonymous,
      answer: d.answer || null,
      answeredAt: d.answeredAt ? d.answeredAt.toISOString() : null,
      isPrivate: !!d.isPrivate,
      createdAt: d.createdAt.toISOString(),
      replies: replies[String(d._id)] ?? [],
    }
  })

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <QnaBoard items={items} projects={projectDocs.map(p => p.name as string)} />
    </div>
  )
}
