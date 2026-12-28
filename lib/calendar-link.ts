import "server-only"

import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Link tải / đăng ký lịch dạy của MỘT giảng viên, ký bằng HMAC để không ai
 * đoán được link lịch của người khác. Khóa: biến `CALENDAR_LINK_SECRET`.
 * Đổi khóa = mọi link cũ hết hiệu lực.
 */
export type CalendarLinkParams = {
  deptId: string
  lecturerId: string
  semesterStart: string
}

function secret(): string | null {
  const s = process.env.CALENDAR_LINK_SECRET?.trim()
  return s && s.length >= 16 ? s : null
}

export function calendarLinksEnabled(): boolean {
  return secret() !== null
}

export function signCalendarLink(p: CalendarLinkParams): string | null {
  const key = secret()
  if (!key) return null
  return createHmac("sha256", key)
    .update(`${p.deptId}\n${p.lecturerId}\n${p.semesterStart}`)
    .digest("base64url")
    .slice(0, 32)
}

export function verifyCalendarLink(
  p: CalendarLinkParams,
  token: string
): boolean {
  const expected = signCalendarLink(p)
  if (!expected || token.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected))
}

/** URL tuyệt đối tới file .ics (https) */
export function calendarFileUrl(
  origin: string,
  p: CalendarLinkParams
): string | null {
  const t = signCalendarLink(p)
  if (!t) return null
  const q = new URLSearchParams({
    d: p.deptId,
    l: p.lecturerId,
    s: p.semesterStart,
    t,
  })
  return `${origin.replace(/\/$/, "")}/api/calendar/ics?${q}`
}

/** Link "Thêm vào Google Calendar" — đăng ký theo URL, tự cập nhật */
export function googleSubscribeUrl(fileUrl: string): string {
  const webcal = fileUrl.replace(/^https?:\/\//, "webcal://")
  return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`
}
