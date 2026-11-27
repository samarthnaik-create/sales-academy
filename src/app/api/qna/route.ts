import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { connectDB } from '@/lib/mongoose'
import { Question, QuestionImage } from '@/models/Question'
import { User } from '@/models/User'
import { Project } from '@/models/Project'
import { str } from '@/lib/validate'
import { emailConfigured, sendEmail, newQuestionEmail, isRealEmail } from '@/lib/email'
import { QNA_MAX_IMAGES, QNA_MAX_IMAGE_BYTES, QNA_MAX_TEXT, QNA_MAX_PENDING, OTHERS_PROJECT, sniffImage } from '@/lib/qna'

export const maxDuration = 60

// Employee posts a question (multipart form: text, anonymous, images[])
export async function POST(req: NextRequest) {
  let user
  try { user = await requireUser() } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (user.role !== 'employee') return NextResponse.json({ error: 'Only employees can ask questions' }, { status: 403 })

  let form: FormData
  try { form = await req.formData() } catch { return NextResponse.json({ error: 'Invalid form' }, { status: 400 }) }

  const text = str(form.get('text'), QNA_MAX_TEXT)
  if (!text) return NextResponse.json({ error: 'Please write your question' }, { status: 400 })
  const anonymous = form.get('anonymous') === 'true'
  const projectInput = str(form.get('project'), 80)
  if (!projectInput) return NextResponse.json({ error: 'Please choose the project your question is about' }, { status: 400 })

  const files = form.getAll('images').filter((f): f is File => f instanceof File && f.size > 0)
  if (files.length > QNA_MAX_IMAGES) return NextResponse.json({ error: `Up to ${QNA_MAX_IMAGES} images` }, { status: 400 })
  const images: { data: Buffer; contentType: string }[] = []
  for (const f of files) {
    if (f.size > QNA_MAX_IMAGE_BYTES) return NextResponse.json({ error: 'An image is too large' }, { status: 400 })
    const data = Buffer.from(await f.arrayBuffer())
    const contentType = sniffImage(data)
    if (!contentType) return NextResponse.json({ error: 'Only photos and screenshots (JPG, PNG, WebP, GIF) can be attached' }, { status: 400 })
    images.push({ data, contentType })
  }

  await connectDB()
  // Must be one of the admin's projects, or Others (stored with the admin's spelling)
  let project = OTHERS_PROJECT
  if (projectInput.toLowerCase() !== OTHERS_PROJECT.toLowerCase()) {
    const p = await Project.findOne({ key: projectInput.toLowerCase() }, { name: 1 }).lean()
    if (!p) return NextResponse.json({ error: 'That project is no longer in the list. Please choose again.' }, { status: 400 })
    project = p.name
  }

  const pending = await Question.countDocuments({ userId: user.id, answer: { $in: [null, ''] } })
  if (pending >= QNA_MAX_PENDING) {
    return NextResponse.json({ error: `You already have ${pending} questions waiting for a reply. Please wait for those to be answered.` }, { status: 429 })
  }

  const question = await Question.create({ userId: user.id, text, project, anonymous })
  if (images.length) {
    const saved = await QuestionImage.insertMany(images.map(i => ({ ...i, questionId: question._id })))
    await Question.updateOne({ _id: question._id }, { $set: { images: saved.map(s => s._id) } })
  }

  // Tell the admins (a failed email never blocks the question)
  if (emailConfigured()) {
    const admins = (await User.find({ role: 'admin' }, { name: 1, email: 1 }).lean()).filter(a => isRealEmail(a.email))
    const link = `${req.nextUrl.origin}/admin/qna`
    await Promise.all(admins.map(async a => {
      const { subject, html } = newQuestionEmail(a.name, user.name ?? 'An employee', anonymous, project, text, link)
      try { await sendEmail(a.email, subject, html) } catch (err) { console.error('Q&A admin email failed', err) }
    }))
  }

  return NextResponse.json({ id: String(question._id) })
}
