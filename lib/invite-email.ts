/**
 * Nội dung email thời khóa biểu gửi giảng viên (tiêu đề, bản text, HTML).
 * Mỗi giảng viên nhận ĐÚNG MỘT email chứa mọi nhóm lớp.
 *
 * HTML viết theo kiểu email: bảng lồng nhau + style inline, không CSS ngoài,
 * không ảnh, để Gmail / Outlook / điện thoại hiển thị giống nhau.
 */
import type { CalendarEvent } from "@/lib/calendar-ics"

const DAY_LABEL: Record<number, string> = {
  2: "Thứ Hai",
  3: "Thứ Ba",
  4: "Thứ Tư",
  5: "Thứ Năm",
  6: "Thứ Sáu",
  7: "Thứ Bảy",
  8: "Chủ nhật",
}

const COLOR = {
  brand: "#1d4ed8",
  brandSoft: "#eff6ff",
  text: "#0f172a",
  muted: "#64748b",
  border: "#e2e8f0",
  page: "#f1f5f9",
}

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

export type InviteEmail = { subject: string; text: string; html: string }

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const pad = (n: number) => String(n).padStart(2, "0")

/** "2027-01-13" → "13/01/2027" */
export function viDate(iso: string): string {
  const [y, m, d] = iso.split("-")
  return `${d}/${m}/${y}`
}

export function inviteTiming(e: CalendarEvent) {
  const s = e.section
  const startHour = Number(e.start.slice(9, 11))
  const endHour = Number(e.end.slice(9, 11))
  const time = `${pad(startHour)}:00–${pad(endHour)}:00`
  const periods =
    s.startPeriod === s.endPeriod
      ? `tiết ${s.startPeriod}`
      : `tiết ${s.startPeriod}–${s.endPeriod}`
  return { day: DAY_LABEL[s.day] ?? `Thứ ${s.day}`, time, periods }
}

// ── Email tổng hợp: cả thời khóa biểu của một giảng viên ─────────────────

export type ScheduleLinks = {
  /** URL tải file .ics */
  download: string | null
  /** URL "Thêm vào Google Calendar" (đăng ký theo link) */
  google: string | null
}

function button(href: string, label: string, primary: boolean): string {
  const bg = primary ? COLOR.brand : "#ffffff"
  const fg = primary ? "#ffffff" : COLOR.brand
  return `<a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;margin:4px 6px 4px 0;padding:11px 18px;border-radius:8px;border:1px solid ${COLOR.brand};background:${bg};color:${fg};font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(label)}</a>`
}

/** Sắp theo thứ rồi tiết bắt đầu */
function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort(
    (a, b) =>
      a.section.day - b.section.day ||
      a.section.startPeriod - b.section.startPeriod ||
      a.section.code.localeCompare(b.section.code)
  )
}

export function buildScheduleEmail(input: {
  events: CalendarEvent[]
  lecturerName: string
  deptName: string
  links: ScheduleLinks
}): InviteEmail {
  const { lecturerName, deptName, links } = input
  const events = sortEvents(input.events)
  const total = events.reduce((n, e) => n + e.occurrences, 0)
  const first = events.map((e) => e.firstDate).sort()[0]
  const last = events
    .map((e) => e.lastDate)
    .sort()
    .at(-1)
  const span = first && last ? `${viDate(first)} → ${viDate(last)}` : ""
  const subject = `Thời khóa biểu giảng dạy ${deptName} — ${lecturerName} (${events.length} nhóm lớp)`

  const textRows = events.map((e) => {
    const s = e.section
    const { day, time, periods } = inviteTiming(e)
    return `  • ${day} ${time} (${periods}) — ${s.code} ${s.courseName}, nhóm ${s.group}, phòng ${s.room || "—"}, tuần ${s.weeksLabel}`
  })
  const text = [
    `Kính gửi thầy/cô ${lecturerName},`,
    "",
    `Khoa / tổ ${deptName} gửi thầy/cô thời khóa biểu giảng dạy học kỳ này: ${events.length} nhóm lớp, ${total} buổi${span ? `, ${span}` : ""}.`,
    "",
    ...textRows,
    "",
    links.google ? `Thêm vào Google Calendar: ${links.google}` : "",
    links.download ? `Tải file .ics: ${links.download}` : "",
    "",
    "Trân trọng,",
    "Giáo vụ — Timetable VLSI",
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n")

  let lastDay = -1
  const tableRows = events
    .map((e) => {
      const s = e.section
      const { day, time, periods } = inviteTiming(e)
      const newDay = s.day !== lastDay
      lastDay = s.day
      const cell = `padding:10px 8px;border-top:1px solid ${COLOR.border};vertical-align:top;`
      return `
                <tr>
                  <td style="${cell}width:72px;font-size:13px;font-weight:700;color:${COLOR.brand};">${newDay ? escapeHtml(day) : ""}</td>
                  <td style="${cell}width:96px;font-size:13px;color:${COLOR.text};white-space:nowrap;"><strong>${escapeHtml(time)}</strong><br><span style="color:${COLOR.muted};">${escapeHtml(periods)}</span></td>
                  <td style="${cell}font-size:13px;color:${COLOR.text};"><strong>${escapeHtml(s.code)}</strong> · ${escapeHtml(s.courseName)}<br><span style="color:${COLOR.muted};">Nhóm ${escapeHtml(s.group)}${s.capacity ? ` · ${s.capacity} SV` : ""} · tuần ${escapeHtml(s.weeksLabel)}</span></td>
                  <td style="${cell}width:64px;font-size:13px;font-weight:600;color:${COLOR.text};white-space:nowrap;">${escapeHtml(s.room || "—")}</td>
                </tr>`
    })
    .join("")

  const buttons = [
    links.google ? button(links.google, "Thêm vào Google Calendar", true) : "",
    links.download ? button(links.download, "Tải file .ics", false) : "",
  ].join("")

  const preheader = `${events.length} nhóm lớp · ${total} buổi${span ? ` · ${span}` : ""}`

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.page};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.page};font-family:${FONT};">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border:1px solid ${COLOR.border};border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:${COLOR.brand};padding:20px 24px;">
              <div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#bfdbfe;">Thời khóa biểu giảng dạy · ${escapeHtml(deptName)}</div>
              <div style="margin-top:6px;font-size:20px;line-height:1.3;font-weight:700;color:#ffffff;">${escapeHtml(lecturerName)}</div>
              <div style="margin-top:4px;font-size:14px;color:#dbeafe;">${events.length} nhóm lớp · ${total} buổi${span ? ` · ${escapeHtml(span)}` : ""}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 24px 4px;font-size:15px;line-height:1.55;color:${COLOR.text};">
              Kính gửi thầy/cô <strong>${escapeHtml(lecturerName)}</strong>,<br>
              Khoa / tổ ${escapeHtml(deptName)} gửi thầy/cô thời khóa biểu giảng dạy học kỳ này.
            </td>
          </tr>
          ${
            buttons
              ? `<tr>
            <td style="padding:12px 24px 4px;">${buttons}</td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding:12px 16px 20px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:${COLOR.muted};">Thứ</td>
                  <td style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:${COLOR.muted};">Giờ</td>
                  <td style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:${COLOR.muted};">Môn · nhóm</td>
                  <td style="padding:6px 8px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:${COLOR.muted};">Phòng</td>
                </tr>${tableRows}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;border-top:1px solid ${COLOR.border};font-size:12px;line-height:1.5;color:${COLOR.muted};">
              Trân trọng,<br>Giáo vụ — Timetable VLSI<br>
              Email gửi tự động từ hệ thống xếp thời khóa biểu. Có sai sót, thầy/cô vui lòng trả lời email này.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

  return { subject, text, html }
}
