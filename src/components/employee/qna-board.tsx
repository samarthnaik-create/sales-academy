'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, Plus, Search, Send, Trash2, X, MessagesSquare, CheckCircle2 } from 'lucide-react'
import type { QnaItem } from '@/lib/qna'
import { QNA_MAX_IMAGES, QNA_MAX_TEXT, OTHERS_PROJECT, projectOptions } from '@/lib/qna'
import { compressImage } from '@/lib/compress-image'
import { QuestionCard } from '@/components/qna/question-card'
import { QnaThread } from '@/components/qna/qna-thread'
import { PageHeader, bandButton } from '@/components/ui/page-header'

type Tab = 'answered' | 'mine'

const selectClass = 'rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30'

export function QnaBoard({ items, projects }: { items: QnaItem[]; projects: string[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [project, setProject] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [files, setFiles] = useState<{ file: File; url: string }[]>([])
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const [posted, setPosted] = useState(false)
  const [tab, setTab] = useState<Tab>('answered')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const mine = items.filter(q => q.mine)
  const waiting = mine.filter(q => !q.answer).length
  const answered = items.filter(q => q.answer)

  const term = search.trim().toLowerCase()
  const shown = (tab === 'answered' ? answered : mine)
    .filter(q => !filter || q.project === filter)
    .filter(q => !term || q.text.toLowerCase().includes(term) || q.answer?.toLowerCase().includes(term))

  function openForm() { setOpen(true); setPosted(false); setError('') }

  function closeForm() {
    files.forEach(f => URL.revokeObjectURL(f.url))
    setOpen(false); setText(''); setProject(''); setAnonymous(false); setFiles([]); setError('')
  }

  function addFiles(list: FileList | null) {
    if (!list) return
    setError('')
    const images = [...list].filter(f => f.type.startsWith('image/'))
    if (images.length < list.length) setError('Only images can be attached')
    const room = QNA_MAX_IMAGES - files.length
    if (images.length > room) setError(`You can attach up to ${QNA_MAX_IMAGES} images`)
    setFiles(prev => [...prev, ...images.slice(0, room).map(file => ({ file, url: URL.createObjectURL(file) }))])
    if (fileInput.current) fileInput.current.value = ''
  }

  function removeFile(i: number) {
    setFiles(prev => {
      URL.revokeObjectURL(prev[i].url)
      return prev.filter((_, j) => j !== i)
    })
  }

  async function post(e: React.FormEvent) {
    e.preventDefault()
    if (!project) { setError('Please choose the project your question is about'); return }
    if (!text.trim()) { setError('Please write your question'); return }
    setError(''); setPosting(true)
    try {
      const form = new FormData()
      form.set('text', text)
      form.set('project', project)
      form.set('anonymous', String(anonymous))
      for (const f of files) form.append('images', await compressImage(f.file), 'image.jpg')
      const res = await fetch('/api/qna', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'Could not post your question'); return }
      closeForm(); setPosted(true); setTab('mine'); setFilter('')
      router.refresh()
    } catch {
      setError('Could not read one of the images. Try a different one.')
    } finally {
      setPosting(false)
    }
  }

  async function remove(id: string) {
    if (!confirm('Delete this question?')) return
    const res = await fetch(`/api/qna/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Questions & Answers"
        title="Q&A"
        subtitle="Learn from questions your colleagues asked. Stuck on something? Ask the admin."
        actions={!open && (
          <button onClick={openForm} className={bandButton}>
            <Plus className="h-4 w-4" /> Post a question
          </button>
        )}
      />

      {posted && !open && (
        <p className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Question sent. You&apos;ll see the answer under My questions once the admin replies.
        </p>
      )}

      {/* Ask (expanded on demand) */}
      {open && (
        <form onSubmit={post} className="animate-fade space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-zinc-900">Post a question</h2>
            <button type="button" onClick={closeForm} aria-label="Close" className="text-zinc-400 transition-colors hover:text-zinc-700">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div>
            <label htmlFor="qna-project" className="mb-1.5 block text-sm font-medium text-zinc-700">Project <span className="text-red-500">*</span></label>
            <select id="qna-project" value={project} onChange={e => setProject(e.target.value)} className={`${selectClass} w-full sm:w-72`}>
              <option value="" disabled>Select the project</option>
              {projects.map(p => <option key={p} value={p}>{p}</option>)}
              <option value={OTHERS_PROJECT}>{OTHERS_PROJECT}</option>
            </select>
          </div>

          <div>
            <label htmlFor="qna-text" className="mb-1.5 block text-sm font-medium text-zinc-700">Your question <span className="text-red-500">*</span></label>
            <textarea
              id="qna-text"
              value={text}
              onChange={e => setText(e.target.value)}
              onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files) } }}
              rows={4}
              maxLength={QNA_MAX_TEXT}
              autoFocus
              placeholder="Describe what you're stuck on. You can paste a screenshot here too."
              className="w-full resize-y rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30"
            />
          </div>

          {files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div key={f.url} className="relative rounded-lg border border-zinc-200 p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                  <img src={f.url} alt={`Attachment ${i + 1}`} className="h-20 w-auto max-w-[8rem] rounded-md object-cover" />
                  <button type="button" onClick={() => removeFile(i)} aria-label="Remove image" className="absolute -right-2 -top-2 rounded-full bg-zinc-800 p-0.5 text-white hover:bg-zinc-950">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={files.length >= QNA_MAX_IMAGES}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50"
              >
                <ImagePlus className="h-4 w-4" /> Add image{files.length ? ` (${files.length}/${QNA_MAX_IMAGES})` : ''}
              </button>
              <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={e => addFiles(e.target.files)} />
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
                <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} className="h-4 w-4 accent-red-800" />
                Post anonymously
              </label>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm text-zinc-700 transition-colors hover:bg-zinc-50">Cancel</button>
              <button type="submit" disabled={posting} className="inline-flex items-center gap-2 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-60">
                <Send className="h-4 w-4" /> {posting ? 'Posting…' : 'Post question'}
              </button>
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            {anonymous
              ? 'Other employees will see "An employee" instead of your name. The admin still sees who asked.'
              : 'Only the admin sees your question until they reply. Then it is shared with all employees, with your name.'}
          </p>
          {error && <p className="text-sm text-red-800">{error}</p>}
        </form>
      )}

      {/* Browse */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
            {([['answered', `Answered (${answered.length})`], ['mine', `My questions (${mine.length})`]] as const).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setTab(v)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${tab === v ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
              >
                {label}
                {v === 'mine' && waiting > 0 && <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 text-xs text-amber-700">{waiting} waiting</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by project" className={selectClass}>
              <option value="">All projects</option>
              {projectOptions(projects, items).map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-zinc-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions" className="w-44 bg-transparent text-sm focus:outline-none" />
            </div>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-12 text-center text-sm text-zinc-400">
            <MessagesSquare className="mx-auto mb-2 h-8 w-8 text-zinc-200" />
            {search || filter ? 'No questions match' : tab === 'answered' ? 'No answered questions yet. Be the first to ask!' : "You haven't asked anything yet"}
          </div>
        ) : (
          shown.map(q => (
            <QuestionCard
              key={q.id}
              q={q}
              actions={q.mine && !q.answer && (
                <button onClick={() => remove(q.id)} aria-label="Delete question" className="p-1 text-zinc-300 transition-colors hover:text-red-700">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            >
              <QnaThread q={q} />
            </QuestionCard>
          ))
        )}
      </div>
    </div>
  )
}
