export const dynamic = 'force-dynamic'

import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Project } from '@/models/Project'
import { Question } from '@/models/Question'
import { Recording } from '@/models/Recording'
import { OTHERS_PROJECT } from '@/lib/qna'
import { PageHeader } from '@/components/ui/page-header'
import { ProjectList } from '@/components/admin/project-list'

// project name -> count
async function countBy(model: typeof Question | typeof Recording) {
  const rows: { _id: string; n: number }[] = await model.aggregate([{ $group: { _id: '$project', n: { $sum: 1 } } }])
  return Object.fromEntries(rows.map(r => [r._id || OTHERS_PROJECT, r.n]))
}

export default async function ProjectsPage() {
  await requireAdmin()
  await connectDB()
  const [docs, questions, recordings] = await Promise.all([
    Project.find().sort({ name: 1 }).lean(),
    countBy(Question),
    countBy(Recording),
  ])

  const projects = docs.map(p => ({
    id: String(p._id),
    name: p.name as string,
    questions: questions[p.name] ?? 0,
    recordings: recordings[p.name] ?? 0,
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        subtitle="The projects employees choose from when asking a Q&A question, and that you tag call recordings with."
      />
      <ProjectList
        projects={projects}
        others={{ questions: questions[OTHERS_PROJECT] ?? 0, recordings: recordings[OTHERS_PROJECT] ?? 0 }}
      />
    </div>
  )
}
