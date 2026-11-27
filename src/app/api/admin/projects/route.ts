import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Project } from '@/models/Project'
import { str } from '@/lib/validate'
import { OTHERS_PROJECT } from '@/lib/qna'

// Admin adds a project name to the Q&A dropdown
export async function POST(req: NextRequest) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const body = await req.json().catch(() => ({}))
  const name = str(body.name, 80)?.replace(/\s+/g, ' ')
  if (!name) return NextResponse.json({ error: 'Enter a project name' }, { status: 400 })
  const key = name.toLowerCase()
  if (key === OTHERS_PROJECT.toLowerCase()) return NextResponse.json({ error: '"Others" is always available' }, { status: 400 })

  await connectDB()
  if (await Project.exists({ key })) return NextResponse.json({ error: `"${name}" is already in the list` }, { status: 409 })
  const p = await Project.create({ name, key })
  return NextResponse.json({ id: String(p._id), name: p.name })
}
