import type { SectionLanguage } from "@/types/section"

export type Schedule = {
  /** Duy nhất trong một khoa: `${sectionKey}-${index}` */
  id: string
  /**
   * Khóa phân công `${code}-${group}` — dùng để đọc/ghi
   * `Department.assignments`. Mang sẵn ở đây để không phải suy ngược từ
   * `id` bằng thao tác cắt chuỗi.
   */
  sectionKey: string
  courseCode: string
  courseName: string
  /** Người hiển thị chính = CB giảng dạy (không dùng CB phụ trách) */
  lecturer: string
  /** Cán bộ giảng dạy (phân công + check trùng lịch) */
  teacher?: string
  room: string
  day: number // 1 = Monday … 7 = Sunday
  startPeriod: number
  endPeriod: number
  className: string
  capacity: number
  weeks: string
  /** Ngôn ngữ giảng dạy — cột «NN» trong file Excel */
  language: SectionLanguage
}

export type Period = {
  period: number
  label: string
  /** Start time HH:mm */
  time: string
  /** End time HH:mm (each period is 1 hour) */
  endTime: string
}

export type DayInfo = {
  day: number
  label: string
  shortLabel: string
}

export type TimetableFilters = {
  search: string
  lecturer: string
  course: string
  room: string
  /** "all" | SectionLanguage */
  language: string
}

export type ViewMode = "week"
