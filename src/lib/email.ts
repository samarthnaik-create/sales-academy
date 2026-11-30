import nodemailer from 'nodemailer'
import { formatDuration, WINDOW_HOURS } from '@/lib/quiz-window'

// Sent through Google Workspace SMTP.
// SMTP_USER: the Workspace account that signs in. SMTP_PASS: its 16-character app password.
// EMAIL_FROM (optional): e.g. "Mohidin Sales Academy <training@mohidins.com>"; an alias must be set up
// as "Send mail as" on that account, or Gmail rewrites it. Defaults to SMTP_USER.
export function emailConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS)
}

let transport: ReturnType<typeof nodemailer.createTransport> | null = null

export async function sendEmail(to: string, subject: string, html: string) {
  // One pooled connection, reused when sending to many people at once
  transport ??= nodemailer.createTransport({
    pool: true,
    maxConnections: 3,
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS?.replace(/\s/g, '') },
  })
  await transport.sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, subject, html })
}

// Placeholder addresses given to employees created without an email
export const isRealEmail = (email?: string | null) => !!email && !email.endsWith('@noemail.local')

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

const formatIST = (d: Date) =>
  d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' IST'

function layout(heading: string, color: string, body: string, link: string, button: string, footer = `You have ${WINDOW_HOURS} hours after each quiz attempt to attempt the next one. Passing or not, any attempt resets the clock.`) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#18181b">
  <div style="background:${color};color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
    <p style="margin:0;font-size:12px;opacity:.85">Mohidin Sales Academy</p>
    <h1 style="margin:6px 0 0;font-size:20px">${heading}</h1>
  </div>
  <div style="border:1px solid #e4e4e7;border-top:0;padding:24px;border-radius:0 0 12px 12px;font-size:14px;line-height:1.6">
    ${body}
    <p style="margin:24px 0 8px"><a href="${link}" style="background:#dc2626;color:#fff;text-decoration:none;padding:10px 20px;border-radius:8px;font-weight:bold;display:inline-block">${button}</a></p>
    ${footer ? `<p style="margin:16px 0 0;font-size:12px;color:#71717a">${footer}</p>` : ''}
  </div>
</div>`
}

export function quizWarningEmail(name: string, day: number, deadline: Date, link: string) {
  return {
    subject: `Reminder: attempt your Chapter ${day} quiz by ${formatIST(deadline)}`,
    html: layout(
      `Chapter ${day} quiz due in ${formatDuration(deadline.getTime() - Date.now())}`, '#d97706',
      `<p>Hi ${esc(name)},</p><p>Your <strong>Chapter ${day}</strong> quiz is due by <strong>${formatIST(deadline)}</strong>. Attempt it before then to stay on track.</p>`,
      link, `Go to Chapter ${day}`),
  }
}

export function quizOverdueEmail(name: string, day: number, deadline: Date, link: string) {
  return {
    subject: `Overdue: your Chapter ${day} quiz`,
    html: layout(
      `Chapter ${day} quiz is overdue`, '#dc2626',
      `<p>Hi ${esc(name)},</p><p>Your <strong>Chapter ${day}</strong> quiz was due by <strong>${formatIST(deadline)}</strong> and hasn't been attempted yet. Please attempt it as soon as possible. Your admin can see missed deadlines.</p>`,
      link, `Attempt Chapter ${day} now`),
  }
}

export function announcementEmail(name: string, title: string, body: string | undefined, link: string) {
  const message = body ? `<p>${esc(body).replace(/\r?\n/g, '<br>')}</p>` : ''
  return {
    subject: `Announcement: ${title}`,
    html: layout(
      esc(title), '#dc2626',
      `<p>Hi ${esc(name)},</p>${message}<p style="color:#71717a">This announcement is also on your Sales Academy dashboard.</p>`,
      link, 'Open Sales Academy', ''),
  }
}

export function newQuestionEmail(adminName: string, askerName: string, anonymous: boolean, project: string, text: string, link: string) {
  const preview = text.length > 600 ? text.slice(0, 600) + '…' : text
  return {
    subject: `New question from ${askerName} (${project})`,
    html: layout(
      'New question in Q&A', '#991b1b',
      `<p>Hi ${esc(adminName)},</p><p><strong>${esc(askerName)}</strong> posted a question about <strong>${esc(project)}</strong>${anonymous ? ' (anonymously, so other employees will not see their name)' : ''}:</p>`
      + `<blockquote style="margin:0;padding:10px 14px;background:#f4f4f5;border-left:3px solid #991b1b;border-radius:4px">${esc(preview).replace(/\r?\n/g, '<br>')}</blockquote>`
      + `<p style="color:#71717a">Other employees see it once you reply.</p>`,
      link, 'Reply in Sales Academy', ''),
  }
}
