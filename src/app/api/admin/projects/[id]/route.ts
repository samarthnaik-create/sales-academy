import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Project } from '@/models/Project'
import { Question } from '@/models/Question'
import { Recording } from '@/models/Recording'
import { isId, str } from '@/lib/validate'
import { OTHERS_PROJECT } from '@/lib/qna'

// Rename a project; questions and recordings tagged with it follow the new name
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = await req.json().catch(() => ({}))
  const name = str(body.name, 80)?.replace(/\s+/g, ' ')
  if (!name) return NextResponse.json({ error: 'Enter a project name' }, { status: 400 })
  const key = name.toLowerCase()
  if (key === OTHERS_PROJECT.toLowerCase()) return NextResponse.json({ error: '"Others" is always available' }, { status: 400 })

  await connectDB()
  const p = await Project.findById(id).lean()
  if (!p) return NextResponse.json({ error: 'This project was deleted' }, { status: 404 })
  if (key !== p.key && await Project.exists({ key })) return NextResponse.json({ error: `"${name}" is already in the list` }, { status: 409 })

  await Project.updateOne({ _id: id }, { $set: { name, key } })
  if (name !== p.name) {
    await Promise.all([
      Question.updateMany({ project: p.name }, { $set: { project: name } }),
      Recording.updateMany({ project: p.name }, { $set: { project: name } }),
    ])
  }
  return NextResponse.json({ ok: true })
}

// Removes a project from the lists. Questions and recordings already tagged keep the name.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await connectDB()
  await Project.deleteOne({ _id: id })
  return NextResponse.json({ ok: true })
}
