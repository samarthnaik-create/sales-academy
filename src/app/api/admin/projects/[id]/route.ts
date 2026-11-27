import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Project } from '@/models/Project'
import { isId } from '@/lib/validate'

// Removes a project from the dropdown. Questions already asked keep their project name.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireAdmin() } catch { return NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  const { id } = await params
  if (!isId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await connectDB()
  await Project.deleteOne({ _id: id })
  return NextResponse.json({ ok: true })
}
