/**
 * Nội dung email lời mời lịch dạy (tiêu đề, bản text, bản HTML).
 *
 * HTML viết theo kiểu email: bảng lồng nhau + style inline, không CSS ngoài,
 * không ảnh, để Gmail / Outlook / điện thoại hiển thị giống nhau. File .ics
 * đính kèm do `buildIcs` dựng — nút Có / Không do ứng dụng mail tự hiện.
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
  warnSoft: "#fffbeb",
  warn: "#b45309",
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

/** "20270303T150000" → "03/03" */
function stampDayMonth(stamp: string): string {
  return `${stamp.slice(6, 8)}/${stamp.slice(4, 6)}`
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

export function buildInviteEmail(
  e: CalendarEvent,
  lecturerName: string
): InviteEmail {
  const s = e.section
  const { day, time, periods } = inviteTiming(e)
  const offWeeks = e.exdates.map(stampDayMonth)
  const subject = `Lịch dạy ${s.code} (${s.group}) — ${day} ${time}, phòng ${s.room || "chưa xếp"}`

  const rows: [string, string][] = [
    ["Môn học", `${s.code} — ${s.courseName}`],
    ["Nhóm", s.capacity ? `${s.group} · sĩ số ${s.capacity}` : s.group],
    ["Thời gian", `${day}, ${time} (${periods})`],
    ["Phòng", s.room || "Chưa xếp phòng"],
    ["Tuần học", s.weeksLabel],
    [
      "Học kỳ",
      `${viDate(e.firstDate)} → ${viDate(e.lastDate)} · ${e.occurrences} buổi`,
    ],
  ]
  if (offWeeks.length) rows.push(["Nghỉ", offWeeks.join(", ")])

  const text = [
    `Kính gửi thầy/cô ${lecturerName},`,
    "",
    `Khoa / tổ ${s.deptName} gửi thầy/cô lịch dạy học kỳ này:`,
    "",
    ...rows.map(([k, v]) => `  ${k}: ${v}`),
    "",
    "Bấm «Có» (Accept / Yes) ngay trong email này để thêm buổi dạy vào Google Calendar / Outlook.",
    "Lịch lặp hằng tuần và đã bỏ các tuần nghỉ. Khi phân công thay đổi, thầy/cô sẽ nhận bản cập nhật thay cho lịch cũ.",
    "",
    "Trân trọng,",
    "Giáo vụ — Timetable VLSI",
  ].join("\n")

  const preheader = `${day} ${time} · phòng ${s.room || "—"} · ${e.occurrences} buổi từ ${viDate(e.firstDate)}`

  const detailRows = rows
    .map(
      ([k, v], i) => `
              <tr>
                <td style="padding:10px 0;${i ? `border-top:1px solid ${COLOR.border};` : ""}width:96px;vertical-align:top;font-size:13px;color:${COLOR.muted};">${escapeHtml(k)}</td>
                <td style="padding:10px 0;${i ? `border-top:1px solid ${COLOR.border};` : ""}vertical-align:top;font-size:14px;color:${COLOR.text};font-weight:${k === "Thời gian" || k === "Phòng" ? 600 : 400};">${escapeHtml(v)}</td>
              </tr>`
    )
    .join("")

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
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${COLOR.border};border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:${COLOR.brand};padding:20px 24px;">
              <div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#bfdbfe;">Lịch giảng dạy · ${escapeHtml(s.deptName)}</div>
              <div style="margin-top:6px;font-size:20px;line-height:1.3;font-weight:700;color:#ffffff;">${escapeHtml(s.code)} · ${escapeHtml(s.courseName)}</div>
              <div style="margin-top:4px;font-size:14px;color:#dbeafe;">Nhóm ${escapeHtml(s.group)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 24px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.brandSoft};border-radius:10px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:22px;font-weight:700;color:${COLOR.brand};">${escapeHtml(day)} · ${escapeHtml(time)}</div>
                    <div style="margin-top:2px;font-size:13px;color:${COLOR.muted};">${escapeHtml(periods)} · phòng <strong style="color:${COLOR.text};">${escapeHtml(s.room || "chưa xếp")}</strong> · ${e.occurrences} buổi</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 24px 4px;font-size:15px;line-height:1.55;color:${COLOR.text};">
              Kính gửi thầy/cô <strong>${escapeHtml(lecturerName)}</strong>,<br>
              Khoa / tổ ${escapeHtml(s.deptName)} gửi thầy/cô lịch dạy học kỳ này.
            </td>
          </tr>
          <tr>
            <td style="padding:4px 24px 8px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${detailRows}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 24px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.warnSoft};border-radius:10px;">
                <tr>
                  <td style="padding:14px 16px;font-size:14px;line-height:1.55;color:${COLOR.text};">
                    <strong style="color:${COLOR.warn};">Thêm vào lịch:</strong> bấm <strong>Có</strong> (Yes / Accept) ở khung lời mời phía trên email.
                    Lịch lặp hằng tuần, đã bỏ các tuần nghỉ. Khi phân công thay đổi, thầy/cô sẽ nhận bản cập nhật thay cho lịch cũ.
                  </td>
                </tr>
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
