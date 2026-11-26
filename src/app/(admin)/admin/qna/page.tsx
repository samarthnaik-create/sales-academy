export const dynamic = 'force-dynamic'

import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question } from '@/models/Question'
import { User } from '@/models/User'
import type { QnaItem } from '@/lib/qna'
import { PageHeader } from '@/components/ui/page-header'
import { QnaAdmin } from '@/components/admin/qna-admin'

export default async function AdminQnaPage() {
  await requireAdmin()
  await connectDB()

  const docs = await Question.find().sort({ createdAt: -1 }).limit(500).lean()
  const names = Object.fromEntries(
    (await User.find({ _id: { $in: [...new Set(docs.map(d => String(d.userId)))] } }, { name: 1 }).lean())
      .map(u => [String(u._id), u.name as string]),
  )

  const items: QnaItem[] = docs.map(d => ({
    id: String(d._id),
    text: d.text,
    images: (d.images ?? []).map(String),
    asker: names[String(d.userId)] ?? 'Removed employee',
    mine: false,
    anonymous: !!d.anonymous,
    answer: d.answer || null,
    answeredAt: d.answeredAt ? d.answeredAt.toISOString() : null,
    isPrivate: !!d.isPrivate,
    createdAt: d.createdAt.toISOString(),
  }))
  const waiting = items.filter(q => !q.answer).length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Q&A"
        subtitle={waiting
          ? `${waiting} question${waiting === 1 ? '' : 's'} waiting for your reply. Employees see a question only after you answer it.`
          : 'All caught up. Employees see a question only after you answer it.'}
      />
      <QnaAdmin items={items} />
    </div>
  )
}
