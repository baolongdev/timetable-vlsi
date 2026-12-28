import { NextRequest, NextResponse } from "next/server"

import { guardRead, guardWrite } from "@/lib/api-guard"
import { buildIcs, isMonday, sectionsToEvents } from "@/lib/calendar-ics"
import { getClientIp, hashClientIp } from "@/lib/client-ip"
import { calendarFileUrl, googleSubscribeUrl } from "@/lib/calendar-link"
import { buildScheduleEmail } from "@/lib/invite-email"
import { isPlausibleEmail, sectionsForLecturer } from "@/lib/lecturer-calendar"
import { mailConfigured, mailSender, sendSchedule } from "@/lib/mailer"
import { loadAllDepartments, loadAllLecturers } from "@/lib/mongo"
import { rateLimit } from "@/lib/rate-limit"
import { checkSendPassword, sendPasswordConfigured } from "@/lib/send-password"
import { slugifyVi } from "@/lib/vi-text"

/** Gửi tuần tự từng lời mời — một giảng viên có thể tới ~20 buổi */
export const maxDuration = 60

/** Tối đa số lượt gửi (mỗi lượt = một giảng viên) / IP / 10 phút */
const SEND_LIMIT = 40
const SEND_WINDOW_MS = 10 * 60_000

/** GET — đã cấu hình gửi mail chưa (để giao diện báo trước) */
export async function GET(request: NextRequest) {
  const denied = guardRead(request)
  if (denied) return denied
  const sender = mailSender()
  return NextResponse.json({
    configured: mailConfigured() && sendPasswordConfigured(),
    passwordRequired: true,
    from: sender?.email ?? null,
  })
}

type Body = {
  deptId?: unknown
  lecturerId?: unknown
  semesterStart?: unknown
  dryRun?: unknown
  /** Mật khẩu gửi mail (CALENDAR_SEND_PASSWORD) */
  password?: unknown
}

/**
 * POST — gửi lịch dạy cho MỘT giảng viên trong ĐÚNG MỘT email: bảng thời
 * khóa biểu cả học kỳ + nút Thêm vào Google Calendar / Tải .ics + file .ics
 * đính kèm. Không bao giờ gửi mỗi môn / mỗi buổi một email.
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
    if (!sendPasswordConfigured()) {
      return NextResponse.json(
        { error: "send_password_not_configured", ...summary },
        { status: 503 }
      )
    }
    const ipKey = hashClientIp(getClientIp(request))
    // Chống dò mật khẩu: tối đa 5 lần sai / IP / 10 phút
    const tries = rateLimit(`mail-pw:${ipKey}`, 5, SEND_WINDOW_MS, {
      peek: true,
    })
    if (!tries.ok) {
      return NextResponse.json(
        { error: "too_many_wrong_passwords", retryAfter: tries.retryAfter },
        { status: 429, headers: { "Retry-After": String(tries.retryAfter) } }
      )
    }
    if (!checkSendPassword(body.password)) {
      rateLimit(`mail-pw:${ipKey}`, 5, SEND_WINDOW_MS)
      return NextResponse.json({ error: "wrong_password" }, { status: 401 })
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

    const attendee = { name: lecturer.name, email: lecturer.email }

    // Chống gửi trùng: mỗi giảng viên tối đa 1 email / 10 phút
    const dup = rateLimit(`mail-to:${lecturer.id}`, 1, SEND_WINDOW_MS)
    if (!dup.ok) {
      return NextResponse.json(
        {
          error: "already_sent_recently",
          retryAfter: dup.retryAfter,
          ...summary,
        },
        { status: 429, headers: { "Retry-After": String(dup.retryAfter) } }
      )
    }

    {
      const linkParams = {
        deptId: dept.id,
        lecturerId: lecturer.id,
        semesterStart,
      }
      const fileUrl = calendarFileUrl(request.nextUrl.origin, linkParams)
      const icsFilename = `lich-day-${slugifyVi(lecturer.name, "giang-vien")}.ics`
      try {
        await sendSchedule({
          to: attendee,
          ...buildScheduleEmail({
            events,
            lecturerName: lecturer.name,
            deptName: dept.name,
            links: {
              download: fileUrl ? `${fileUrl}&dl=1` : null,
              google: fileUrl ? googleSubscribeUrl(fileUrl) : null,
            },
          }),
          ics: buildIcs(events, {
            method: "PUBLISH",
            calendarName: `Lịch dạy ${dept.name} — ${lecturer.name}`,
          }),
          icsFilename,
        })
      } catch (e) {
        console.error("[api/calendar/invite] schedule", lecturer.id, e)
        return NextResponse.json(
          { error: "send_failed", ...summary },
          { status: 502 }
        )
      }
      return NextResponse.json({
        ok: true,
        sent: 1,
        failed: [],
        ...summary,
      })
    }
  } catch (e) {
    console.error("[api/calendar/invite POST]", e)
    return NextResponse.json({ error: "server_error" }, { status: 502 })
  }
}
