export const dynamic = 'force-dynamic'

import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question } from '@/models/Question'
import { User } from '@/models/User'
import { visibleTo, type QnaItem } from '@/lib/qna'
import { PageHeader } from '@/components/ui/page-header'
import { QnaBoard } from '@/components/employee/qna-board'

export default async function QnaPage() {
  const user = await requireUser()
  await connectDB()

  const docs = await Question.find(visibleTo(user.id)).sort({ answeredAt: -1, createdAt: -1 }).limit(300).lean()
  const askerIds = [...new Set(docs.filter(d => !d.anonymous).map(d => String(d.userId)))]
  const names = Object.fromEntries(
    (await User.find({ _id: { $in: askerIds } }, { name: 1 }).lean()).map(u => [String(u._id), u.name as string]),
  )

  const items: QnaItem[] = docs.map(d => {
    const mine = String(d.userId) === user.id
    return {
      id: String(d._id),
      text: d.text,
      images: (d.images ?? []).map(String),
      asker: mine ? 'You' : d.anonymous ? 'An employee' : names[String(d.userId)] ?? 'Former employee',
      mine,
      anonymous: !!d.anonymous,
      answer: d.answer || null,
      answeredAt: d.answeredAt ? d.answeredAt.toISOString() : null,
      isPrivate: !!d.isPrivate,
      createdAt: d.createdAt.toISOString(),
    }
  })

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Questions & Answers"
        title="Q&A"
        subtitle="Stuck on something? Ask here. Once the admin answers, everyone can learn from it."
      />
      <QnaBoard items={items} />
    </div>
  )
}
