'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { upload, uploadPresigned } from '@vercel/blob/client'
import { AlertTriangle, CheckCircle2, ChevronDown, FileAudio, Headphones, Pencil, Plus, Trash2, X, XCircle } from 'lucide-react'
import { OTHERS_PROJECT, projectOptions } from '@/lib/qna'
import { RECORDING_KINDS, RECORDING_MAX_BYTES, RECORDING_PREFIX, formatDuration, type RecordingItem, type RecordingKind } from '@/lib/recordings'
import { RecordingCard } from '@/components/recordings/recording-card'
import { RichTextEditor } from '@/components/ui/rich-text-editor'

interface Employee { id: string; name: string }

const inputClass = 'w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30'

// Reads an audio file's length in the browser, and checks browsers can play it at all
function probeAudio(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const a = new Audio()
    a.preload = 'metadata'
    a.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(a.duration) }
    a.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unplayable')) }
    a.src = url
  })
}

function RecordingForm({ initial, kind, projects, uploadMode, onClose, onSaved }: {
  initial?: RecordingItem
  uploadMode: 'token' | 'presigned'
  kind: RecordingKind
  projects: string[]
  onClose: () => void
  onSaved: () => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [section, setSection] = useState<RecordingKind>(initial?.kind ?? kind)
  const [project, setProject] = useState(initial?.project ?? '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  async function pick(f: File | undefined) {
    setError(''); setFile(null); setDuration(null)
    if (!f) return
    if (!f.type.startsWith('audio/')) { setError('Please choose an audio file (MP3, M4A, WAV…)'); return }
    if (f.size > RECORDING_MAX_BYTES) { setError('The file is larger than 100 MB'); return }
    try {
      setDuration(await probeAudio(f))
      setFile(f)
      if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
    } catch {
      setError("Browsers can't play this file format (often .amr call recordings). Please convert it to MP3 or M4A first.")
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!initial && !file) { setError('Please choose the audio file'); return }
    if (!title.trim()) { setError('Please give the recording a title'); return }
    if (!project) { setError('Please choose a project'); return }
    setError(''); setSaving(true)
    try {
      let audio = {}
      if (file) {
        setProgress(0)
        const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-')
        const send = uploadMode === 'presigned' ? uploadPresigned : upload
        const blob = await send(`${RECORDING_PREFIX}${safeName}`, file, {
          access: 'private',
          handleUploadUrl: '/api/admin/recordings/upload',
          contentType: file.type,
          multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: p => setProgress(Math.round(p.percentage)),
        })
        audio = { blobUrl: blob.url, contentType: file.type, size: file.size, durationSec: duration }
      }
      const res = await fetch(initial ? `/api/admin/recordings/${initial.id}` : '/api/admin/recordings', {
        method: initial ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, kind: section, project, note, ...audio }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'Could not save the recording'); return }
      onSaved()
    } catch (err) {
      setError(err instanceof Error && err.message ? `Upload failed: ${err.message}` : 'Upload failed. Please try again.')
    } finally {
      setSaving(false); setProgress(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:py-10">
      <form onSubmit={save} className="w-full max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-zinc-900">{initial ? 'Edit recording' : 'Add recording'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-zinc-400 transition-colors hover:text-zinc-600"><X className="h-5 w-5" /></button>
        </div>

        {/* Audio */}
        <div>
          <span className="mb-1.5 block text-sm font-medium text-zinc-700">Call recording {!initial && <span className="text-red-500">*</span>}</span>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-zinc-300 px-4 py-3">
            <FileAudio className="h-5 w-5 shrink-0 text-zinc-400" />
            <span className="min-w-0 flex-1 truncate text-sm text-zinc-700">
              {file ? `${file.name} · ${(file.size / 1048576).toFixed(1)} MB${duration ? ` · ${formatDuration(duration)}` : ''}`
                : initial ? 'Keep the current audio, or choose a new file to replace it' : 'MP3, M4A, WAV or OGG, up to 100 MB'}
            </span>
            <button type="button" onClick={() => fileInput.current?.click()} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 transition-colors hover:bg-zinc-50">
              {file || initial ? 'Choose another' : 'Choose file'}
            </button>
            <input ref={fileInput} type="file" accept="audio/*" hidden aria-label="Audio file" onChange={e => pick(e.target.files?.[0])} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="rec-title" className="mb-1.5 block text-sm font-medium text-zinc-700">Title <span className="text-red-500">*</span></label>
            <input id="rec-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Handling a price objection" className={inputClass} />
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium text-zinc-700">Section <span className="text-red-500">*</span></span>
            <div className="flex gap-2">
              {(['do', 'dont'] as const).map(k => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSection(k)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border-2 py-2 text-sm font-medium transition-colors ${section === k ? 'border-red-800 bg-red-50 text-red-900' : 'border-zinc-200 text-zinc-500 hover:border-zinc-300'}`}
                >
                  {k === 'do' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {RECORDING_KINDS[k].short}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="rec-project" className="mb-1.5 block text-sm font-medium text-zinc-700">Project <span className="text-red-500">*</span></label>
            <select id="rec-project" value={project} onChange={e => setProject(e.target.value)} className={`${inputClass} bg-white`}>
              <option value="" disabled>Select the project</option>
              {projects.map(p => <option key={p} value={p}>{p}</option>)}
              <option value={OTHERS_PROJECT}>{OTHERS_PROJECT}</option>
            </select>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-zinc-700">Notes</span>
          <RichTextEditor value={note} onChange={setNote} placeholder="What was said on the call, why it works (or doesn't), what to say instead…" />
        </div>

        {progress !== null && (
          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-500"><span>Uploading audio…</span><span>{progress}%</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100"><div className="h-full bg-red-800 transition-[width]" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
        {error && <p className="text-sm text-red-800">{error}</p>}

        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm text-zinc-700 transition-colors hover:bg-zinc-50">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-red-800 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-60">
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Add recording'}
          </button>
        </div>
      </form>
    </div>
  )
}

function Listeners({ heard, employees }: { heard: string[]; employees: Employee[] }) {
  const [open, setOpen] = useState(false)
  const set = new Set(heard)
  const yes = employees.filter(e => set.has(e.id))
  const no = employees.filter(e => !set.has(e.id))
  return (
    <div className="mt-4 border-t border-zinc-100 pt-3">
      <button onClick={() => setOpen(o => !o)} className="flex w-full items-center justify-between text-sm">
        <span className="inline-flex items-center gap-1.5 text-zinc-600">
          <Headphones className="h-4 w-4 text-zinc-400" />
          <strong className="text-zinc-900">{yes.length}</strong> of {employees.length} employees listened
        </span>
        <ChevronDown className={`h-4 w-4 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-green-700">Listened ({yes.length})</p>
            {yes.length ? yes.map(e => <p key={e.id} className="text-zinc-700">{e.name}</p>) : <p className="text-zinc-400">No one yet</p>}
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">Not yet ({no.length})</p>
            {no.length ? no.map(e => <p key={e.id} className="text-zinc-500">{e.name}</p>) : <p className="text-zinc-400">Everyone listened</p>}
          </div>
        </div>
      )}
    </div>
  )
}

export function RecordingManager({ items, heardBy, employees, projects, storageReady, uploadMode }: {
  items: RecordingItem[]
  heardBy: Record<string, string[]>
  employees: Employee[]
  projects: string[]
  storageReady: boolean
  uploadMode: 'token' | 'presigned'
}) {
  const router = useRouter()
  const [tab, setTab] = useState<RecordingKind>('do')
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<RecordingItem | 'new' | null>(null)

  const shown = items.filter(r => r.kind === tab && (!filter || r.project === filter))

  async function remove(r: RecordingItem) {
    if (!confirm(`Delete "${r.title}"? The audio file is deleted too, and employees can no longer play it.`)) return
    const res = await fetch(`/api/admin/recordings/${r.id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  return (
    <div className="space-y-4">
      {!storageReady && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Recording storage isn&apos;t connected yet, so audio can&apos;t be uploaded. In Vercel, open this project → <strong>Storage</strong> → <strong>Create</strong> → <strong>Blob</strong> (private), connect it to the project, then redeploy.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
          {(['do', 'dont'] as const).map(k => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${tab === k ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
            >
              {k === 'do' ? <CheckCircle2 className="h-4 w-4 text-green-700" /> : <XCircle className="h-4 w-4 text-red-800" />}
              {RECORDING_KINDS[k].short}
              <span className="rounded-full bg-zinc-200 px-1.5 text-xs text-zinc-600">{items.filter(r => r.kind === k).length}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by project" className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30">
            <option value="">All projects</option>
            {projectOptions(projects, items).map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <button
            onClick={() => setEditing('new')}
            disabled={!storageReady}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Add recording
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-14 text-center text-sm text-zinc-400">
          <Headphones className="mx-auto mb-2 h-8 w-8 text-zinc-200" />
          {filter ? 'No recordings for this project' : `No "${RECORDING_KINDS[tab].short.toLowerCase()}" recordings yet`}
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {shown.map(r => (
            <RecordingCard
              key={r.id}
              r={r}
              actions={<>
                <button onClick={() => setEditing(r)} aria-label="Edit recording" className="p-1 text-zinc-300 transition-colors hover:text-zinc-700"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => remove(r)} aria-label="Delete recording" className="p-1 text-zinc-300 transition-colors hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
              </>}
              footer={<Listeners heard={heardBy[r.id] ?? []} employees={employees} />}
            />
          ))}
        </div>
      )}

      {editing && (
        <RecordingForm
          initial={editing === 'new' ? undefined : editing}
          kind={tab}
          projects={projects}
          uploadMode={uploadMode}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh() }}
        />
      )}
    </div>
  )
}
