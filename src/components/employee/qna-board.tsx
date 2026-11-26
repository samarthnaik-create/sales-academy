'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, Search, Send, Trash2, X, MessagesSquare } from 'lucide-react'
import type { QnaItem } from '@/lib/qna'
import { QNA_MAX_IMAGES, QNA_MAX_TEXT } from '@/lib/qna'
import { compressImage } from '@/lib/compress-image'
import { QuestionCard } from '@/components/qna/question-card'

type Tab = 'answered' | 'mine'

export function QnaBoard({ items }: { items: QnaItem[] }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [files, setFiles] = useState<{ file: File; url: string }[]>([])
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const [posted, setPosted] = useState(false)
  const [tab, setTab] = useState<Tab>('answered')
  const [search, setSearch] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const mine = items.filter(q => q.mine)
  const waiting = mine.filter(q => !q.answer).length
  const answered = items.filter(q => q.answer)

  const list = tab === 'answered' ? answered : mine
  const term = search.trim().toLowerCase()
  const shown = term ? list.filter(q => q.text.toLowerCase().includes(term) || q.answer?.toLowerCase().includes(term)) : list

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
    if (!text.trim()) { setError('Please write your question'); return }
    setError(''); setPosted(false); setPosting(true)
    try {
      const form = new FormData()
      form.set('text', text)
      form.set('anonymous', String(anonymous))
      for (const f of files) form.append('images', await compressImage(f.file), 'image.jpg')
      const res = await fetch('/api/qna', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'Could not post your question'); return }
      files.forEach(f => URL.revokeObjectURL(f.url))
      setText(''); setAnonymous(false); setFiles([]); setPosted(true); setTab('mine')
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
      {/* Ask */}
      <form onSubmit={post} className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
        <label htmlFor="qna-text" className="block font-semibold text-zinc-900">Ask a question</label>
        <textarea
          id="qna-text"
          value={text}
          onChange={e => { setText(e.target.value); setPosted(false) }}
          onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files) } }}
          rows={4}
          maxLength={QNA_MAX_TEXT}
          placeholder="Describe what you're stuck on. You can paste a screenshot here too."
          className="w-full resize-y rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30"
        />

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
          <button type="submit" disabled={posting} className="inline-flex items-center gap-2 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-60">
            <Send className="h-4 w-4" /> {posting ? 'Posting…' : 'Post question'}
          </button>
        </div>
        <p className="text-xs text-zinc-400">
          {anonymous
            ? 'Other employees will see "An employee" instead of your name. The admin still sees who asked.'
            : 'Only the admin sees your question until they reply. Then it is shared with all employees, with your name.'}
        </p>
        {error && <p className="text-sm text-red-800">{error}</p>}
        {posted && <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">Question sent. You&apos;ll see the answer here once the admin replies.</p>}
      </form>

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
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions" className="w-48 bg-transparent text-sm focus:outline-none" />
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-12 text-center text-sm text-zinc-400">
            <MessagesSquare className="mx-auto mb-2 h-8 w-8 text-zinc-200" />
            {search ? 'No questions match your search' : tab === 'answered' ? 'No answered questions yet. Be the first to ask!' : "You haven't asked anything yet"}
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
            />
          ))
        )}
      </div>
    </div>
  )
}
