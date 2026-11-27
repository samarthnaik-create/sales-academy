'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FolderOpen, Plus, Trash2, X } from 'lucide-react'
import { bandButtonGhost } from '@/components/ui/page-header'
import { OTHERS_PROJECT } from '@/lib/qna'

interface Project { id: string; name: string }

// Admin: the list of projects employees choose from when asking a Q&A question
export function ProjectManager({ projects }: { projects: Project[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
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

  async function remove(p: Project) {
    if (!confirm(`Remove "${p.name}" from the list? Questions already asked about it keep their project.`)) return
    const res = await fetch(`/api/admin/projects/${p.id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  return (
    <>
      <button onClick={() => { setOpen(true); setError('') }} className={bandButtonGhost}>
        <FolderOpen className="h-4 w-4" /> Projects ({projects.length})
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-bold text-zinc-900">Q&amp;A projects</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="text-zinc-400 transition-colors hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-zinc-500">Employees pick one of these when they post a question.</p>

            <form onSubmit={add} className="flex gap-2">
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                maxLength={80}
                placeholder="New project name"
                aria-label="New project name"
                autoFocus
                className="flex-1 rounded-lg border border-zinc-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30"
              />
              <button type="submit" disabled={saving || !name.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-900 disabled:opacity-50">
                <Plus className="h-4 w-4" /> Add
              </button>
            </form>
            {error && <p className="mt-2 text-sm text-red-800">{error}</p>}

            <ul className="mt-4 max-h-72 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200">
              {projects.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="text-sm text-zinc-800">{p.name}</span>
                  <button onClick={() => remove(p)} aria-label={`Remove ${p.name}`} className="p-1 text-zinc-300 transition-colors hover:text-red-700">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 bg-zinc-50 px-3 py-2.5">
                <span className="text-sm text-zinc-500">{OTHERS_PROJECT}</span>
                <span className="text-xs text-zinc-400">always shown last</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
