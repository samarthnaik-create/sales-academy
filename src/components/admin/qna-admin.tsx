'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MessagesSquare, Pencil, Search, Send, Trash2 } from 'lucide-react'
import type { QnaItem } from '@/lib/qna'
import { QNA_MAX_TEXT, projectOptions } from '@/lib/qna'
import { QuestionCard } from '@/components/qna/question-card'
import { QnaThread } from '@/components/qna/qna-thread'

type Tab = 'waiting' | 'answered'

function ReplyForm({ q, onDone, onCancel }: { q: QnaItem; onDone: () => void; onCancel?: () => void }) {
  const [answer, setAnswer] = useState(q.answer ?? '')
  const [isPrivate, setIsPrivate] = useState(q.isPrivate)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!answer.trim()) { setError('Please write a reply'); return }
    setError(''); setSaving(true)
    const res = await fetch(`/api/admin/qna/${q.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer, isPrivate }),
    })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) { setError(data.error || 'Could not save the reply'); return }
    onDone()
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t border-zinc-100 pt-4">
      <textarea
        value={answer}
        onChange={e => setAnswer(e.target.value)}
        rows={3}
        maxLength={QNA_MAX_TEXT}
        placeholder="Write your answer…"
        aria-label="Answer"
        className="w-full resize-y rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex cursor-pointer items-start gap-2 text-sm text-zinc-700">
          <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} className="mt-0.5 h-4 w-4 accent-red-800" />
          <span>
            Reply privately
            <span className="block text-xs text-zinc-400">{isPrivate ? `Only ${q.asker} will see this question and answer` : 'Question and answer will be shown to all employees'}</span>
          </span>
        </label>
        <div className="flex gap-2">
          {onCancel && <button type="button" onClick={onCancel} className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50">Cancel</button>}
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-red-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-60">
            <Send className="h-4 w-4" /> {saving ? 'Saving…' : q.answer ? 'Save answer' : isPrivate ? 'Reply privately' : 'Reply & publish'}
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-red-800">{error}</p>}
    </form>
  )
}

export function QnaAdmin({ items, projects }: { items: QnaItem[]; projects: string[] }) {
  const router = useRouter()
  const waiting = items.filter(q => !q.answer)
  // Answered: threads with new replies first, then latest answers
  const hasNew = (q: QnaItem) => q.replies.some(r => r.isNew)
  const answered = items.filter(q => q.answer).sort((a, b) =>
    Number(hasNew(b)) - Number(hasNew(a)) || (b.answeredAt ?? '').localeCompare(a.answeredAt ?? ''))
  const newReplies = items.reduce((n, q) => n + q.replies.filter(r => r.isNew).length, 0)
  const [tab, setTab] = useState<Tab>(waiting.length ? 'waiting' : 'answered')
  const [editing, setEditing] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')

  const list = tab === 'waiting' ? [...waiting].reverse() : answered // oldest waiting first
  const term = search.trim().toLowerCase()
  const shown = list
    .filter(q => !filter || q.project === filter)
    .filter(q => !term || [q.text, q.answer ?? '', q.asker].some(s => s.toLowerCase().includes(term)))

  async function remove(q: QnaItem) {
    if (!confirm(`Delete this question from ${q.asker}? It will be removed for everyone.`)) return
    const res = await fetch(`/api/qna/${q.id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  const done = () => { setEditing(null); router.refresh() }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
          {([['waiting', 'Waiting for reply', waiting.length], ['answered', 'Answered', answered.length]] as const).map(([v, label, n]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${tab === v ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
            >
              {label}
              <span className={`ml-1.5 rounded-full px-1.5 text-xs ${v === 'waiting' && n > 0 ? 'bg-red-800 text-white' : 'bg-zinc-200 text-zinc-600'}`}>{n}</span>
              {v === 'answered' && newReplies > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-white">{newReplies} new {newReplies === 1 ? 'reply' : 'replies'}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by project" className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30">
            <option value="">All projects</option>
            {projectOptions(projects, items).map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions or names" className="w-56 bg-transparent text-sm focus:outline-none" />
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-12 text-center text-sm text-zinc-400">
          <MessagesSquare className="mx-auto mb-2 h-8 w-8 text-zinc-200" />
          {search || filter ? 'No questions match' : tab === 'waiting' ? 'No questions waiting. All caught up!' : 'No answered questions yet'}
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {shown.map(q => (
            <QuestionCard
              key={q.id}
              q={q}
              showRealName
              actions={<>
                {q.answer && editing !== q.id && (
                  <button onClick={() => setEditing(q.id)} aria-label="Edit answer" className="p-1 text-zinc-300 transition-colors hover:text-zinc-700">
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                <button onClick={() => remove(q)} aria-label="Delete question" className="p-1 text-zinc-300 transition-colors hover:text-red-700">
                  <Trash2 className="h-4 w-4" />
                </button>
              </>}
            >
              {!q.answer && <ReplyForm q={q} onDone={done} />}
              {q.answer && editing === q.id && <ReplyForm q={q} onDone={done} onCancel={() => setEditing(null)} />}
              {q.answer && <QnaThread q={q} adminView />}
            </QuestionCard>
          ))}
        </div>
      )}
    </div>
  )
}
