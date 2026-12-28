import { NextRequest, NextResponse } from "next/server"

import { guardRead, guardWrite } from "@/lib/api-guard"
import {
  buildIcs,
  isMonday,
  sectionsToEvents,
  type CalendarEvent,
} from "@/lib/calendar-ics"
import { getClientIp, hashClientIp } from "@/lib/client-ip"
import { isPlausibleEmail, sectionsForLecturer } from "@/lib/lecturer-calendar"
import { mailConfigured, mailSender, sendInvite } from "@/lib/mailer"
import { loadAllDepartments, loadAllLecturers } from "@/lib/mongo"
import { rateLimit } from "@/lib/rate-limit"

/** Gửi tuần tự từng lời mời — một giảng viên có thể tới ~20 buổi */
export const maxDuration = 60

/** Tối đa số lượt gửi (mỗi lượt = một giảng viên) / IP / 10 phút */
const SEND_LIMIT = 40
const SEND_WINDOW_MS = 10 * 60_000

const DAY_LABEL: Record<number, string> = {
  2: "Thứ 2",
  3: "Thứ 3",
  4: "Thứ 4",
  5: "Thứ 5",
  6: "Thứ 6",
  7: "Thứ 7",
  8: "Chủ nhật",
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** GET — đã cấu hình gửi mail chưa (để giao diện báo trước) */
export async function GET(request: NextRequest) {
  const denied = guardRead(request)
  if (denied) return denied
  const sender = mailSender()
  return NextResponse.json({
    configured: mailConfigured(),
    from: sender?.email ?? null,
  })
}

type Body = {
  deptId?: unknown
  lecturerId?: unknown
  semesterStart?: unknown
  dryRun?: unknown
}

/**
 * POST — gửi lời mời lịch cho MỘT giảng viên, mỗi buổi học một email.
 *
 * Người gọi chỉ chọn khoa + giảng viên; địa chỉ email luôn lấy từ DB, không
 * bao giờ nhận từ request — route này không thể bị dùng để gửi mail tới địa
 * chỉ tùy ý.
 */
export async function POST(request: NextRequest) {
  const denied = guardWrite(request)
  if (denied) return denied

  let body: Body
  try {
    body = (await request.json()) as Body
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 })
  }
  const deptId = typeof body.deptId === "string" ? body.deptId : ""
  const lecturerId = typeof body.lecturerId === "string" ? body.lecturerId : ""
  const semesterStart =
    typeof body.semesterStart === "string" ? body.semesterStart : ""
  const dryRun = body.dryRun === true
  if (!deptId || !lecturerId) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 })
  }
  if (!isMonday(semesterStart)) {
    return NextResponse.json(
      { error: "semester_start_not_monday" },
      { status: 400 }
    )
  }

  try {
    const [departments, lecturers] = await Promise.all([
      loadAllDepartments(),
      loadAllLecturers(),
    ])
    const dept = departments.find((d) => d.id === deptId)
    const lecturer = lecturers.find((l) => l.id === lecturerId)
    if (!dept || !lecturer) {
      return NextResponse.json({ error: "not_found" }, { status: 404 })
    }

    const { events, skipped } = sectionsToEvents(
      sectionsForLecturer(dept, lecturer.name),
      semesterStart,
      lecturer.staffId || lecturer.id
    )
    const summary = {
      lecturer: lecturer.name,
      email: lecturer.email ?? null,
      events: events.length,
      skipped: skipped.map((s) => `${s.code}-${s.group}`),
    }
    if (dryRun) return NextResponse.json({ ok: true, dryRun: true, ...summary })

    if (!isPlausibleEmail(lecturer.email)) {
      return NextResponse.json(
        { error: "lecturer_has_no_email", ...summary },
        { status: 422 }
      )
    }
    if (!mailConfigured()) {
      return NextResponse.json(
        { error: "mail_not_configured", ...summary },
        { status: 503 }
      )
    }
    if (events.length === 0) {
      return NextResponse.json({ ok: true, sent: 0, failed: [], ...summary })
    }

    const ip = hashClientIp(getClientIp(request))
    const rl = rateLimit(`mail:${ip}`, SEND_LIMIT, SEND_WINDOW_MS)
    if (!rl.ok) {
      return NextResponse.json(
        { error: "rate_limited", retryAfter: rl.retryAfter },
        { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
      )
    }

    const organizer = mailSender()!
    const attendee = { name: lecturer.name, email: lecturer.email }
    let sent = 0
    const failed: string[] = []
    for (const event of events) {
      try {
        await sendInvite({
          to: attendee,
          ...inviteContent(event, dept.name, lecturer.name),
          ics: buildIcs([event], { method: "REQUEST", organizer, attendee }),
        })
        sent++
      } catch (e) {
        console.error("[api/calendar/invite] send", event.uid, e)
        failed.push(event.summary)
      }
    }
    return NextResponse.json({
      ok: failed.length === 0,
      sent,
      failed,
      ...summary,
    })
  } catch (e) {
    console.error("[api/calendar/invite POST]", e)
    return NextResponse.json({ error: "server_error" }, { status: 502 })
  }
}

function inviteContent(
  e: CalendarEvent,
  deptName: string,
  lecturerName: string
): { subject: string; text: string; html: string } {
  const startHour = Number(e.start.slice(9, 11))
  const endHour = Number(e.end.slice(9, 11))
  const weekday = new Date(`${e.firstDate}T00:00:00Z`).getUTCDay()
  const dayLabel = DAY_LABEL[weekday === 0 ? 8 : weekday + 1] ?? ""
  const time = `${String(startHour).padStart(2, "0")}:00–${String(endHour).padStart(2, "0")}:00`
  const subject = `Lịch dạy: ${e.summary} — ${dayLabel} ${time}`
  const lines = [
    `Kính gửi ${lecturerName},`,
    "",
    `Đây là lời mời lịch cho buổi dạy ${e.summary} (${deptName}).`,
    `Thời gian: ${dayLabel}, ${time}, từ ${e.firstDate} đến ${e.lastDate} (${e.occurrences} buổi).`,
    `Phòng: ${e.location || "—"}`,
    "",
    "Bấm «Có» (Accept) trong email này để thêm buổi dạy vào lịch của thầy/cô.",
    "Khi phân công thay đổi, hệ thống sẽ gửi bản cập nhật thay cho lịch cũ.",
    "",
    e.description,
  ]
  const html = `<div style="font-family:system-ui,sans-serif;font-size:14px;line-height:1.5">${lines
    .map((l) => (l ? escapeHtml(l).replace(/\n/g, "<br>") : "<br>"))
    .join("<br>")}</div>`
  return { subject, text: lines.join("\n"), html }
}
