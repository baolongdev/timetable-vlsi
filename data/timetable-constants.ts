/**
 * Hằng số khung lưới thời khóa biểu — KHÔNG chứa dữ liệu môn / nhóm lớp.
 *
 * Tách riêng khỏi dữ liệu là có chủ đích: gần như mọi component của lưới đều
 * cần `DAYS` / `PERIODS`, nếu để chung file với dữ liệu tĩnh thì mỗi trang
 * đều kéo theo hàng trăm dòng data vào bundle client.
 */
import type { DayInfo, Period } from "@/types/timetable"

/**
 * Số tuần của một học kỳ — độ dài pattern tuần trong file Excel.
 *
 * Cũng là kích thước tập "mọi tuần" mà `parseWeeksToSet` trả về khi không
 * đọc được nhãn tuần (fail OPEN). Hằng này phải khớp với pattern thực tế
 * trong file, nếu không việc dò trùng lịch sẽ lệch.
 */
export const SEMESTER_WEEK_COUNT = 25

/**
 * Thứ Hai của tuần 1 — HK262 (HK2 2026–2027) khai giảng 11/01/2027 theo
 * thông báo lịch học vụ năm học 2026–2027 của Trường ĐH Bách khoa. Khớp với
 * pattern tuần trong file phân công: tuần 4–5 nghỉ = 01–14/02/2027 (Tết).
 * Dùng làm mặc định cho dialog gửi lịch; đổi học kỳ thì sửa ở đây hoặc đặt
 * biến NEXT_PUBLIC_SEMESTER_START.
 */
export const SEMESTER_START_DATE =
  process.env.NEXT_PUBLIC_SEMESTER_START || "2027-01-11"

/** 16 periods × 1 hour, 06:00 → 22:00 */
export const PERIODS: Period[] = Array.from({ length: 16 }, (_, i) => {
  const h = i + 6
  const fmt = (v: number) => `${String(v).padStart(2, "0")}:00`
  return {
    period: i + 1,
    label: `Tiết ${i + 1}`,
    time: fmt(h),
    endTime: fmt(h + 1),
  }
})

/** Mon–Sun — file gốc dùng Thứ 2–8 (8 = CN) */
export const DAYS: DayInfo[] = [
  { day: 1, label: "Thứ 2", shortLabel: "T2" },
  { day: 2, label: "Thứ 3", shortLabel: "T3" },
  { day: 3, label: "Thứ 4", shortLabel: "T4" },
  { day: 4, label: "Thứ 5", shortLabel: "T5" },
  { day: 5, label: "Thứ 6", shortLabel: "T6" },
  { day: 6, label: "Thứ 7", shortLabel: "T7" },
  { day: 7, label: "Chủ nhật", shortLabel: "CN" },
]

export const PERIOD_HEIGHT = 72

export function getPeriodRangeLabel(startPeriod: number, endPeriod: number) {
  const start = PERIODS.find((p) => p.period === startPeriod)
  const end = PERIODS.find((p) => p.period === endPeriod)
  if (start && end) return `${start.time} — ${end.endTime}`
  // Periods outside the table (17+): tiết p chạy (p+5):00 → (p+6):00
  const fmt = (h: number) => `${String(h).padStart(2, "0")}:00`
  return `${fmt(startPeriod + 5)} — ${fmt(endPeriod + 6)}`
}

export function getPeriodSpanLabel(startPeriod: number, endPeriod: number) {
  if (startPeriod === endPeriod) return `Tiết ${startPeriod}`
  return `Tiết ${startPeriod}–${endPeriod}`
}

/** Nhãn thứ: 2–7 → "Thứ N", 8 → "CN" (theo quy ước cột «Thứ» của file Excel) */
export function getSectionDayLabel(day: number): string {
  if (day === 8) return "CN"
  return `Thứ ${day}`
}
