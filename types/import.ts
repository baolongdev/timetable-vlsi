import type { SectionLanguage } from "@/types/section"

/** Một dòng nhóm lớp đọc từ file Excel phân công giảng dạy */
export type ImportedSection = {
  /** Cột A — Cán bộ phụ trách (thường trống, chờ phân công) */
  lead?: string
  /** Cột B — Cán bộ giảng dạy (thường trống, chờ phân công) */
  teacher?: string
  /** Cột C — Thứ 2–8 (8 = CN) */
  day: number
  startPeriod: number
  endPeriod: number
  /** Cột E — MMH */
  code: string
  courseName: string
  group: string
  capacity: number
  room: string
  weeksLabel: string
  language: SectionLanguage
  /** Cột L — Tổ chuyên môn */
  department: string
  /** Sheet gốc trong workbook (CNPM, KTMT…) */
  sheet: string
}

/** Phân công do người dùng chọn trên UI, key = `${code}-${group}` */
export type Assignment = {
  /** Cán bộ giảng dạy */
  teacher?: string
  /** Loại thành phần dùng tính KPI; có thể được gợi ý từ mã nhóm và cần xác nhận. */
  componentType?: "LT" | "BT" | "TN" | "BTL" | "DA" | ""
  /** Chương trình chỉ cần chọn để xác định hệ số LT tiếng Việt. */
  programType?: "undergraduate" | "graduate" | ""
}

/**
 * Danh sách thuộc tính phân công được phép ghi qua API.
 *
 * `satisfies` khiến danh sách này KHÔNG THỂ lệch khỏi `Assignment`: gõ sai
 * tên hoặc để lại tên đã bỏ là lỗi biên dịch. Route `PATCH .../assign` lặp
 * theo danh sách này thay vì hardcode `assignments.<key>.teacher`, nên thêm
 * một thuộc tính (vd. ghi chú, phòng ghi đè) chỉ cần khai báo ở hai chỗ
 * trong file này — route không phải sửa nữa.
 *
 * Trước đây thiếu seam này thì một thuộc tính mới sẽ ghi được vào
 * localStorage, hiển thị bình thường, rồi bị xoá ở vòng poll kế tiếp — không
 * một lỗi biên dịch nào.
 */
export const ASSIGNMENT_FIELDS = [
  "teacher",
  "componentType",
  "programType",
] as const satisfies readonly (keyof Assignment)[]

export type AssignmentField = (typeof ASSIGNMENT_FIELDS)[number]

export type ImportState = {
  fileName: string | null
  sections: ImportedSection[]
  assignments: Record<string, Assignment>
}

export function sectionKey(s: { code: string; group: string }): string {
  return `${s.code}-${s.group}`
}
