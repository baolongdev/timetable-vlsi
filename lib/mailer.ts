import "server-only"

import nodemailer, { type Transporter } from "nodemailer"

/**
 * Gửi mail qua SMTP. Chọn SMTP thay vì API riêng của một nhà cung cấp để đổi
 * dịch vụ chỉ là đổi biến môi trường:
 *
 * | Dịch vụ              | SMTP_HOST            | SMTP_PORT | SMTP_USER       |
 * |----------------------|----------------------|-----------|-----------------|
 * | Gmail (app password) | smtp.gmail.com       | 465       | địa chỉ Gmail   |
 * | Resend               | smtp.resend.com      | 465       | resend          |
 * | Brevo                | smtp-relay.brevo.com | 587       | login của Brevo |
 *
 * Xem docs/calendar-invites.md.
 */

type MailConfig = {
  host: string
  port: number
  user: string
  pass: string
  from: string
  fromName: string
}

function readConfig(): MailConfig | null {
  const host = process.env.SMTP_HOST?.trim()
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS?.trim()
  if (!host || !user || !pass) return null
  const port = Number(process.env.SMTP_PORT?.trim() || 465)
  const from = process.env.MAIL_FROM?.trim() || user
  return {
    host,
    port: Number.isFinite(port) ? port : 465,
    user,
    pass,
    from,
    fromName: process.env.MAIL_FROM_NAME?.trim() || "Giáo vụ — Timetable VLSI",
  }
}

export function mailConfigured(): boolean {
  return readConfig() !== null
}

/** Địa chỉ gửi đi — cũng là ORGANIZER của lời mời lịch */
export function mailSender(): { name: string; email: string } | null {
  const c = readConfig()
  return c ? { name: c.fromName, email: c.from } : null
}

type MailGlobal = { __vlsiMailer?: { key: string; transport: Transporter } }

function getTransport(c: MailConfig): Transporter {
  const g = globalThis as unknown as MailGlobal
  const key = `${c.host}:${c.port}:${c.user}`
  if (g.__vlsiMailer?.key !== key) {
    g.__vlsiMailer = {
      key,
      transport: nodemailer.createTransport({
        host: c.host,
        port: c.port,
        // 465 = TLS ngay từ đầu; 587 = STARTTLS
        secure: c.port === 465,
        auth: { user: c.user, pass: c.pass },
      }),
    }
  }
  return g.__vlsiMailer.transport
}

export type InviteMail = {
  to: { name: string; email: string }
  subject: string
  text: string
  html: string
  /** Nội dung .ics với METHOD:REQUEST */
  ics: string
}

/**
 * Gửi một lời mời lịch. `icalEvent` khiến nodemailer đặt phần
 * text/calendar; method=REQUEST đúng chỗ Gmail / Outlook cần để hiện nút
 * Có / Không / Có thể ngay trong mail.
 */
export async function sendInvite(mail: InviteMail): Promise<void> {
  const c = readConfig()
  if (!c) throw new Error("mail_not_configured")
  await getTransport(c).sendMail({
    from: { name: c.fromName, address: c.from },
    to: { name: mail.to.name, address: mail.to.email },
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    icalEvent: {
      method: "REQUEST",
      filename: "invite.ics",
      content: mail.ics,
    },
  })
}

export type ScheduleMail = {
  to: { name: string; email: string }
  subject: string
  text: string
  html: string
  /** File .ics METHOD:PUBLISH đính kèm */
  ics: string
  icsFilename: string
}

/** Email tổng hợp thời khóa biểu, kèm file .ics để nhập lịch */
export async function sendSchedule(mail: ScheduleMail): Promise<void> {
  const c = readConfig()
  if (!c) throw new Error("mail_not_configured")
  await getTransport(c).sendMail({
    from: { name: c.fromName, address: c.from },
    to: { name: mail.to.name, address: mail.to.email },
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    attachments: [
      {
        filename: mail.icsFilename,
        content: mail.ics,
        contentType: "text/calendar; charset=utf-8; method=PUBLISH",
      },
    ],
  })
}
