import { NextRequest, NextResponse } from "next/server"

import { guardRead } from "@/lib/api-guard"
import { buildIcs, isMonday, sectionsToEvents } from "@/lib/calendar-ics"
import { verifyCalendarLink } from "@/lib/calendar-link"
import { sectionsForLecturer } from "@/lib/lecturer-calendar"
import { loadAllDepartments, loadAllLecturers } from "@/lib/mongo"
import { slugifyVi } from "@/lib/vi-text"

/**
 * GET /api/calendar/ics?d=<khoa>&l=<giảng viên>&s=<thứ Hai tuần 1>&t=<chữ ký>
 *
 * Trả lịch dạy hiện tại của một giảng viên dạng .ics (METHOD:PUBLISH).
 * Dùng cho nút "Tải file .ics" trong email (`&dl=1`) và cho Google Calendar
 * đăng ký theo URL — Google tải lại định kỳ nên lịch tự cập nhật khi đổi
 * phân công. Không có chữ ký hợp lệ → 404.
 */
export async function GET(request: NextRequest) {
  const denied = guardRead(request)
  if (denied) return denied

  const q = request.nextUrl.searchParams
  const params = {
    deptId: q.get("d") ?? "",
    lecturerId: q.get("l") ?? "",
    semesterStart: q.get("s") ?? "",
  }
  if (
    !params.deptId ||
    !params.lecturerId ||
    !isMonday(params.semesterStart) ||
    !verifyCalendarLink(params, q.get("t") ?? "")
  ) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  try {
    const [departments, lecturers] = await Promise.all([
      loadAllDepartments(),
      loadAllLecturers(),
    ])
    const dept = departments.find((d) => d.id === params.deptId)
    const lecturer = lecturers.find((l) => l.id === params.lecturerId)
    if (!dept || !lecturer) {
      return NextResponse.json({ error: "not_found" }, { status: 404 })
    }
    const { events } = sectionsToEvents(
      sectionsForLecturer(dept, lecturer.name),
      params.semesterStart,
      lecturer.staffId || lecturer.id
    )
    const ics = buildIcs(events, {
      method: "PUBLISH",
      calendarName: `Lịch dạy ${dept.name} — ${lecturer.name}`,
    })
    const filename = `lich-day-${slugifyVi(lecturer.name, "giang-vien")}.ics`
    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `${q.get("dl") ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": "private, max-age=300",
      },
    })
  } catch (e) {
    console.error("[api/calendar/ics]", e)
    return NextResponse.json({ error: "server_error" }, { status: 502 })
  }
}
