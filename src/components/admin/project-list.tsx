'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, FolderOpen, Pencil, Plus, Trash2, X } from 'lucide-react'
import { OTHERS_PROJECT } from '@/lib/qna'

interface ProjectRow { id: string; name: string; questions: number; recordings: number }

const inputClass = 'w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30'

const usage = (q: number, r: number) =>
  [`${q} question${q === 1 ? '' : 's'}`, `${r} recording${r === 1 ? '' : 's'}`].join(' · ')

function Row({ p }: { p: ProjectRow }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(p.name)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function rename(e: React.FormEvent) {
    e.preventDefault()
    if (name.trim() === p.name) { setEditing(false); return }
    setError(''); setSaving(true)
    const res = await fetch(`/api/admin/projects/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) { setError(data.error || 'Could not rename'); return }
    setEditing(false)
    router.refresh()
  }

  async function remove() {
    const used = p.questions + p.recordings
    const msg = used
      ? `Remove "${p.name}"? It disappears from the project lists. The ${usage(p.questions, p.recordings)} already tagged with it keep the name.`
      : `Remove "${p.name}"?`
    if (!confirm(msg)) return
    const res = await fetch(`/api/admin/projects/${p.id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  return (
    <li className="px-5 py-4">
      {editing ? (
        <form onSubmit={rename} className="flex flex-wrap items-center gap-2">
          <input value={name} onChange={e => setName(e.target.value)} maxLength={80} autoFocus aria-label="Project name" className={`${inputClass} max-w-sm flex-1`} />
          <button type="submit" disabled={saving || !name.trim()} aria-label="Save name" className="rounded-lg bg-red-800 p-2.5 text-white transition-colors hover:bg-red-900 disabled:opacity-50"><Check className="h-4 w-4" /></button>
          <button type="button" onClick={() => { setEditing(false); setName(p.name); setError('') }} aria-label="Cancel" className="rounded-lg border border-zinc-300 p-2.5 text-zinc-600 transition-colors hover:bg-zinc-50"><X className="h-4 w-4" /></button>
          {(p.questions + p.recordings) > 0 && <p className="w-full text-xs text-zinc-400">The {usage(p.questions, p.recordings)} tagged with it will show the new name.</p>}
          {error && <p className="w-full text-sm text-red-800">{error}</p>}
        </form>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-800"><FolderOpen className="h-4 w-4" /></span>
            <div className="min-w-0">
              <p className="truncate font-medium text-zinc-900">{p.name}</p>
              <p className="text-xs text-zinc-500">{usage(p.questions, p.recordings)}</p>
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <button onClick={() => setEditing(true)} aria-label={`Rename ${p.name}`} className="p-1.5 text-zinc-300 transition-colors hover:text-zinc-700"><Pencil className="h-4 w-4" /></button>
            <button onClick={remove} aria-label={`Remove ${p.name}`} className="p-1.5 text-zinc-300 transition-colors hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </li>
  )
}

export function ProjectList({ projects, others }: { projects: ProjectRow[]; others: { questions: number; recordings: number } }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError(''); setSaving(true)
    const res = await fetch('/api/admin/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    const data = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) { setError(data.error || 'Could not add the project'); return }
    setName('')
    router.refresh()
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-5 py-4">
          <h2 className="font-semibold text-zinc-900">All projects <span className="font-normal text-zinc-400">({projects.length + 1})</span></h2>
        </div>
        <ul className="divide-y divide-zinc-100">
          {projects.map(p => <Row key={p.id} p={p} />)}
          <li className="flex items-center gap-3 bg-zinc-50/60 px-5 py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500"><FolderOpen className="h-4 w-4" /></span>
            <div>
              <p className="font-medium text-zinc-600">{OTHERS_PROJECT}</p>
              <p className="text-xs text-zinc-400">{usage(others.questions, others.recordings)} · always shown last, can&apos;t be removed</p>
            </div>
          </li>
        </ul>
      </div>

      <form onSubmit={add} className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Add a project</h2>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="e.g. Hamlet Towers" aria-label="New project name" className={inputClass} />
        {error && <p className="text-sm text-red-800">{error}</p>}
        <button type="submit" disabled={saving || !name.trim()} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-50">
          <Plus className="h-4 w-4" /> {saving ? 'Adding…' : 'Add project'}
        </button>
        <p className="text-xs text-zinc-400">It appears straight away in the Q&amp;A form and the Recordings form.</p>
      </form>
    </div>
  )
}
