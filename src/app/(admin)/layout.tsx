import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { Sidebar } from '@/components/layout/sidebar'
import { connectDB } from '@/lib/mongoose'
import { Question } from '@/models/Question'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/login')
  if (session.user.role !== 'admin') redirect('/dashboard')

  await connectDB()
  const qnaWaiting = await Question.countDocuments({ answer: { $in: [null, ''] } })

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50">
      <Sidebar userName={session.user.name ?? 'Admin'} role={session.user.role} qnaWaiting={qnaWaiting} />
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-8">
          {children}
        </div>
      </main>
    </div>
  )
}
