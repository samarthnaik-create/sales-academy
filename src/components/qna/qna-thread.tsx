'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CornerDownRight, EyeOff, ImagePlus, MessageSquareReply, Send, ShieldCheck, Trash2, X } from 'lucide-react'
import { QNA_MAX_IMAGES, QNA_MAX_TEXT, type QnaItem, type ReplyItem } from '@/lib/qna'
import { compressImage } from '@/lib/compress-image'
import { QnaImages } from '@/components/qna/question-card'

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
})

function Reply({ r, canDelete, onDelete, adminView }: { r: ReplyItem; canDelete: boolean; onDelete: () => void; adminView: boolean }) {
  return (
    <li className={`rounded-xl px-4 py-3 ${r.byAdmin ? 'border border-red-100 bg-red-50/50' : r.isNew ? 'border border-amber-200 bg-amber-50/60' : 'bg-zinc-50'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
          <span className="font-semibold text-zinc-800">{r.author}</span>
          {r.byAdmin && <span className="inline-flex items-center gap-1 rounded-full bg-red-800 px-2 py-0.5 font-medium text-white"><ShieldCheck className="h-3 w-3" /> Admin</span>}
          {r.anonymous && (adminView || r.mine) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-200/70 px-2 py-0.5 text-zinc-600"><EyeOff className="h-3 w-3" /> Anonymous to others</span>
          )}
          {r.isNew && <span className="rounded-full bg-amber-500 px-2 py-0.5 font-medium text-white">New</span>}
          <span>· {when(r.createdAt)}</span>
        </div>
        {canDelete && (
          <button onClick={onDelete} aria-label="Delete reply" className="shrink-0 p-0.5 text-zinc-300 transition-colors hover:text-red-700">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-zinc-800">{r.text}</p>
      <QnaImages ids={r.images} />
    </li>
  )
}

function ReplyForm({ questionId, adminView, onDone, onCancel }: { questionId: string; adminView: boolean; onDone: () => void; onCancel: () => void }) {
  const [text, setText] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [files, setFiles] = useState<{ file: File; url: string }[]>([])
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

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
    setFiles(prev => { URL.revokeObjectURL(prev[i].url); return prev.filter((_, j) => j !== i) })
  }

  function cancel() { files.forEach(f => URL.revokeObjectURL(f.url)); onCancel() }

  async function post(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) { setError('Please write your reply'); return }
    setError(''); setPosting(true)
    try {
      const form = new FormData()
      form.set('text', text)
      form.set('anonymous', String(anonymous))
      for (const f of files) form.append('images', await compressImage(f.file), 'image.jpg')
      const res = await fetch(`/api/qna/${questionId}/replies`, { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'Could not post your reply'); return }
      files.forEach(f => URL.revokeObjectURL(f.url))
      onDone()
    } catch {
      setError('Could not read one of the images. Try a different one.')
    } finally {
      setPosting(false)
    }
  }

  return (
    <form onSubmit={post} className="animate-fade space-y-3 rounded-xl border border-zinc-200 bg-white p-3">
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files) } }}
        rows={3}
        maxLength={QNA_MAX_TEXT}
        autoFocus
        aria-label="Your reply"
        placeholder="Ask a follow-up question or add to the answer. You can paste a screenshot too."
        className="w-full resize-y rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30"
      />
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <div key={f.url} className="relative rounded-lg border border-zinc-200 p-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img src={f.url} alt={`Attachment ${i + 1}`} className="h-16 w-auto max-w-[7rem] rounded-md object-cover" />
              <button type="button" onClick={() => removeFile(i)} aria-label="Remove image" className="absolute -right-2 -top-2 rounded-full bg-zinc-800 p-0.5 text-white hover:bg-zinc-950">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={files.length >= QNA_MAX_IMAGES}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50"
          >
            <ImagePlus className="h-3.5 w-3.5" /> Add image{files.length ? ` (${files.length}/${QNA_MAX_IMAGES})` : ''}
          </button>
          <input type="file" ref={fileInput} accept="image/*" multiple hidden aria-label="Reply images" onChange={e => addFiles(e.target.files)} />
          {!adminView && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-700">
              <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} className="h-3.5 w-3.5 accent-red-800" />
              Post anonymously
            </label>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={cancel} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 transition-colors hover:bg-zinc-50">Cancel</button>
          <button type="submit" disabled={posting} className="inline-flex items-center gap-1.5 rounded-lg bg-red-800 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-60">
            <Send className="h-3.5 w-3.5" /> {posting ? 'Posting…' : 'Post reply'}
          </button>
        </div>
      </div>
      {!adminView && (
        <p className="text-xs text-zinc-400">
          {anonymous ? 'Others will see "An employee". The admin still sees who posted.' : 'Your reply is shown straight away to everyone who can see this question.'}
        </p>
      )}
      {error && <p className="text-xs text-red-800">{error}</p>}
    </form>
  )
}

// Follow-up thread under an answered question
export function QnaThread({ q, adminView = false }: { q: QnaItem; adminView?: boolean }) {
  const router = useRouter()
  const [replying, setReplying] = useState(false)
  if (!q.answer) return null

  async function remove(id: string) {
    if (!confirm('Delete this reply?')) return
    const res = await fetch(`/api/qna/replies/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  return (
    <div className="mt-3 space-y-2 pl-3 sm:pl-5">
      {q.replies.length > 0 && (
        <>
          <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            <CornerDownRight className="h-3.5 w-3.5" /> {q.replies.length} {q.replies.length === 1 ? 'reply' : 'replies'}
          </p>
          <ul className="space-y-2">
            {q.replies.map(r => <Reply key={r.id} r={r} adminView={adminView} canDelete={adminView || r.mine} onDelete={() => remove(r.id)} />)}
          </ul>
        </>
      )}
      {replying ? (
        <ReplyForm questionId={q.id} adminView={adminView} onCancel={() => setReplying(false)} onDone={() => { setReplying(false); router.refresh() }} />
      ) : (
        <button onClick={() => setReplying(true)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-red-800 transition-colors hover:bg-red-50">
          <MessageSquareReply className="h-4 w-4" /> Reply
        </button>
      )}
    </div>
  )
}
