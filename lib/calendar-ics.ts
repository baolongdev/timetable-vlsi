/**
 * Dựng lời mời lịch (iCalendar, RFC 5545) cho lịch giảng dạy của một giảng
 * viên — thuần hàm, không phụ thuộc driver hay biến môi trường, dùng chung
 * cho server (gửi mail) và client (tải file .ics).
 *
 * Mỗi dòng nhóm lớp (một buổi trong tuần) = một VEVENT lặp hằng tuần:
 *   RRULE:FREQ=WEEKLY;COUNT=<tuần cuối − tuần đầu + 1>
 *   EXDATE: các tuần nghỉ ở giữa (vd. Tết)
 * COUNT được tính TRƯỚC khi trừ EXDATE (RFC 5545 §3.8.5.1), nên không cần
 * quy đổi UNTIL sang UTC.
 *
 * Giờ học theo đúng quy ước của lưới thời khóa biểu trong app: tiết p bắt đầu
 * (p+5):00, mỗi tiết 1 giờ (xem `PERIODS` trong data/timetable-constants.ts).
 */
import { weeksFromLabel } from "@/lib/section-format"

export const CALENDAR_TZID = "Asia/Ho_Chi_Minh"
const PRODID = "-//Timetable VLSI//Lich giang day//VI"
const UID_DOMAIN = "timetable-vlsi"

export type CalendarSection = {
  deptId: string
  deptName: string
  code: string
  courseName: string
  group: string
  /** Thứ theo file Excel: 2–7, 8 = Chủ nhật */
  day: number
  startPeriod: number
  endPeriod: number
  room: string
  weeksLabel: string
  capacity?: number
}

export type CalendarPerson = { name: string; email: string }

export type CalendarEvent = {
  uid: string
  summary: string
  location: string
  description: string
  /** Giờ địa phương Asia/Ho_Chi_Minh, dạng YYYYMMDDTHHmmss */
  start: string
  end: string
  /** Số lần lặp kể cả tuần nghỉ (để dùng với EXDATE) */
  count: number
  /** Các buổi bị bỏ (giờ địa phương, cùng giờ với start) */
  exdates: string[]
  /** Số buổi học thực tế */
  occurrences: number
  /** Ngày buổi đầu / buổi cuối, YYYY-MM-DD — để hiển thị */
  firstDate: string
  lastDate: string
  /** Nhóm lớp gốc — để dựng nội dung email */
  section: CalendarSection
}

// ── Ngày tháng ───────────────────────────────────────────────────────────

/** "2027-01-11" → Date UTC lúc 00:00; null nếu sai định dạng */
export function parseISODate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.getUTCMonth() === Number(m[2]) - 1 ? d : null
}

/** Ngày bắt đầu học kỳ phải là thứ Hai của tuần 1 */
export function isMonday(value: string): boolean {
  return parseISODate(value)?.getUTCDay() === 1
}

const pad = (n: number) => String(n).padStart(2, "0")

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000)
}

function isoDate(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** Ngày + giờ địa phương → "YYYYMMDDTHHmm00" */
function localStamp(d: Date, hour: number): string {
  return `${isoDate(d).replaceAll("-", "")}T${pad(hour)}0000`
}

/** Thời điểm hiện tại theo UTC, dạng DTSTAMP */
function utcStamp(now: Date): string {
  return now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
}

// ── Dựng sự kiện ─────────────────────────────────────────────────────────

function slug(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "x"
  )
}

/**
 * Một buổi học → một sự kiện lặp. Trả về null nếu không đủ dữ liệu để đặt
 * lịch (thiếu tuần, thứ hoặc tiết không hợp lệ) — không bao giờ đoán.
 *
 * @param semesterStart thứ Hai của tuần 1, "YYYY-MM-DD"
 * @param personKey     định danh người nhận (MSCB hoặc email) — đưa vào UID
 *                      để hai người dạy chung một nhóm không đè lịch nhau
 */
export function sectionToEvent(
  s: CalendarSection,
  semesterStart: string,
  personKey: string
): CalendarEvent | null {
  const monday = parseISODate(semesterStart)
  const weeks = weeksFromLabel(s.weeksLabel)
  if (!monday || !weeks) return null
  if (!Number.isInteger(s.day) || s.day < 2 || s.day > 8) return null
  if (s.startPeriod < 1 || s.endPeriod < s.startPeriod) return null

  const first = weeks[0]
  const last = weeks[weeks.length - 1]
  const taught = new Set(weeks)
  const dateOf = (week: number) => addDays(monday, (week - 1) * 7 + (s.day - 2))
  const startHour = s.startPeriod + 5
  const endHour = s.endPeriod + 6

  const exdates: string[] = []
  for (let w = first; w <= last; w++) {
    if (!taught.has(w)) exdates.push(localStamp(dateOf(w), startHour))
  }

  const periods =
    s.startPeriod === s.endPeriod
      ? `Tiết ${s.startPeriod}`
      : `Tiết ${s.startPeriod}–${s.endPeriod}`

  return {
    uid:
      [
        slug(s.deptId),
        slug(s.code),
        slug(s.group),
        `t${s.day}`,
        `p${s.startPeriod}-${s.endPeriod}`,
        slug(personKey),
      ].join(".") + `@${UID_DOMAIN}`,
    summary: `${s.code} · ${s.courseName} (${s.group})`,
    location: s.room,
    description: [
      `Môn: ${s.code} — ${s.courseName}`,
      `Nhóm: ${s.group}${s.capacity ? ` · Sĩ số ${s.capacity}` : ""}`,
      `${periods} · Phòng ${s.room || "—"}`,
      `Tuần học: ${s.weeksLabel}`,
      `Khoa / tổ: ${s.deptName}`,
      "",
      "Lịch được gửi từ hệ thống Timetable VLSI.",
    ].join("\n"),
    start: localStamp(dateOf(first), startHour),
    end: localStamp(dateOf(first), endHour),
    count: last - first + 1,
    exdates,
    occurrences: weeks.length,
    firstDate: isoDate(dateOf(first)),
    lastDate: isoDate(dateOf(last)),
    section: s,
  }
}

/** Mọi buổi dạy của một người → danh sách sự kiện (bỏ dòng không đặt lịch được) */
export function sectionsToEvents(
  sections: CalendarSection[],
  semesterStart: string,
  personKey: string
): { events: CalendarEvent[]; skipped: CalendarSection[] } {
  const events: CalendarEvent[] = []
  const skipped: CalendarSection[] = []
  const seen = new Set<string>()
  for (const s of sections) {
    const e = sectionToEvent(s, semesterStart, personKey)
    if (!e) {
      skipped.push(s)
      continue
    }
    // File có thể lặp một dòng y hệt — chỉ mời một lần
    if (seen.has(e.uid)) continue
    seen.add(e.uid)
    events.push(e)
  }
  return { events, skipped }
}

// ── Ghi ra văn bản iCalendar ─────────────────────────────────────────────

/** Escape TEXT theo RFC 5545 §3.3.11 */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n")
}

/** Giá trị tham số (CN=…) có ký tự đặc biệt phải đặt trong ngoặc kép */
function paramValue(value: string): string {
  const clean = value.replace(/"/g, "'")
  return /[;:,]/.test(clean) ? `"${clean}"` : clean
}

/** Gập dòng dài hơn 75 octet (RFC 5545 §3.1), không cắt giữa ký tự UTF-8 */
function fold(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ""
  let size = 0
  for (const ch of line) {
    const bytes = encoder.encode(ch).length
    const limit = parts.length === 0 ? 75 : 74 // dòng nối có 1 khoảng trắng đầu
    if (size + bytes > limit) {
      parts.push(current)
      current = ""
      size = 0
    }
    current += ch
    size += bytes
  }
  parts.push(current)
  return parts.join("\r\n ")
}

const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${CALENDAR_TZID}`,
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:+0700",
  "TZOFFSETTO:+0700",
  "TZNAME:+07",
  "END:STANDARD",
  "END:VTIMEZONE",
]

export type IcsOptions = {
  /** REQUEST = lời mời có nút Chấp nhận; PUBLISH = file để nhập lịch */
  method: "REQUEST" | "PUBLISH"
  organizer?: CalendarPerson
  attendee?: CalendarPerson
  /**
   * Phải tăng mỗi lần gửi lại để ứng dụng lịch nhận là BẢN CẬP NHẬT của sự
   * kiện cũ (cùng UID) thay vì bỏ qua. Mặc định: số giây Unix hiện tại.
   */
  sequence?: number
  now?: Date
  /** Tên lịch khi nhập / đăng ký (X-WR-CALNAME) */
  calendarName?: string
}

function eventLines(e: CalendarEvent, opts: IcsOptions, now: Date): string[] {
  const sequence = opts.sequence ?? Math.floor(now.getTime() / 1000)
  const lines = [
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `SEQUENCE:${sequence}`,
    `DTSTART;TZID=${CALENDAR_TZID}:${e.start}`,
    `DTEND;TZID=${CALENDAR_TZID}:${e.end}`,
    `RRULE:FREQ=WEEKLY;COUNT=${e.count}`,
  ]
  if (e.exdates.length > 0) {
    lines.push(`EXDATE;TZID=${CALENDAR_TZID}:${e.exdates.join(",")}`)
  }
  lines.push(
    `SUMMARY:${escapeText(e.summary)}`,
    `LOCATION:${escapeText(e.location)}`,
    `DESCRIPTION:${escapeText(e.description)}`,
    "STATUS:CONFIRMED",
    "TRANSP:OPAQUE"
  )
  if (opts.organizer) {
    lines.push(
      `ORGANIZER;CN=${paramValue(opts.organizer.name)}:mailto:${opts.organizer.email}`
    )
  }
  if (opts.attendee) {
    lines.push(
      `ATTENDEE;CN=${paramValue(opts.attendee.name)};ROLE=REQ-PARTICIPANT;` +
        `PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${opts.attendee.email}`
    )
  }
  lines.push("END:VEVENT")
  return lines
}

/** Một hoặc nhiều sự kiện → nội dung file .ics (CRLF, đã gập dòng) */
export function buildIcs(events: CalendarEvent[], opts: IcsOptions): string {
  const now = opts.now ?? new Date()
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${PRODID}`,
    "CALSCALE:GREGORIAN",
    `METHOD:${opts.method}`,
    ...(opts.calendarName
      ? [
          `X-WR-CALNAME:${escapeText(opts.calendarName)}`,
          `X-WR-TIMEZONE:${CALENDAR_TZID}`,
          "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
          "X-PUBLISHED-TTL:PT12H",
        ]
      : []),
    ...VTIMEZONE,
    ...events.flatMap((e) => eventLines(e, opts, now)),
    "END:VCALENDAR",
  ]
  return lines.map(fold).join("\r\n") + "\r\n"
}
