'use client'
import { useState } from 'react'
import { Headphones, Search } from 'lucide-react'
import { projectOptions } from '@/lib/qna'
import type { RecordingItem } from '@/lib/recordings'
import { RecordingCard } from '@/components/recordings/recording-card'

export function RecordingList({ items, projects }: { items: RecordingItem[]; projects: string[] }) {
  const [listened, setListened] = useState<Set<string>>(() => new Set(items.filter(i => i.listened).map(i => i.id)))
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')

  function markListened(id: string) {
    setListened(prev => new Set(prev).add(id))
    fetch(`/api/recordings/${id}/listened`, { method: 'POST' }).catch(() => {})
  }

  const term = search.trim().toLowerCase()
  const shown = items
    .filter(r => !filter || r.project === filter)
    .filter(r => !term || r.title.toLowerCase().includes(term) || r.note.replace(/<[^>]+>/g, ' ').toLowerCase().includes(term))

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-14 text-center text-sm text-zinc-400">
        <Headphones className="mx-auto mb-2 h-8 w-8 text-zinc-200" />
        No recordings here yet. Your admin will add some soon.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter by project" className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-red-800/30">
          <option value="">All projects</option>
          {projectOptions(projects, items).map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search recordings" className="w-44 bg-transparent text-sm focus:outline-none" />
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-400">No recordings match</p>
      ) : (
        shown.map(r => <RecordingCard key={r.id} r={{ ...r, listened: listened.has(r.id) }} onListened={markListened} />)
      )}
    </div>
  )
}
