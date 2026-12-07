/**
 * Xuất file Excel phân công giảng dạy theo đúng mẫu của Khoa
 * (`PhancongGD_ToCM.xlsx`): mỗi khoa / tổ một sheet, 12 cột, pattern Tiết và
 * Lịch học giữ dạng chuỗi gốc — nhưng hai cột đầu (Mã số CB, Họ và tên CB)
 * được điền theo phân công trên app.
 *
 * File xuất ra nhập lại được bằng chính `readAssignmentWorkbook`; test
 * `export-assignment-xlsx.test.ts` khoá điều đó lại.
 *
 * Module này nạp thư viện `xlsx` (nặng) — phía giao diện nên `import()` động
 * khi người dùng bấm xuất thay vì import tĩnh.
 */
import * as XLSX from "xlsx"

import { findLecturerByName } from "@/lib/lecturer-staff"
import { getEffectiveAssignment } from "@/lib/schedule-builder"
import { periodRangeToPattern, weeksLabelToPattern } from "@/lib/section-format"
import type { Department } from "@/types/department"
import type { Lecturer } from "@/types/lecturer"

/** Đúng thứ tự và tên cột của sheet tổ chuyên môn trong file mẫu */
export const ASSIGNMENT_EXPORT_HEADERS = [
  "Mã số CB",
  "Họ và tên CB",
  "Thứ",
  "Tiết",
  "MMH",
  "Tên môn học",
  "Nhóm",
  "Sĩ số",
  "Phòng",
  "Lịch học (tuần)",
  "Ngôn ngữ",
  "Tổ chuyên môn",
] as const

/** Độ rộng cột (ký tự) — vừa đủ đọc, cột tên môn rộng như file mẫu */
const COLUMN_WIDTHS = [10, 24, 6, 18, 9, 45, 7, 7, 12, 27, 9, 28]

type Cell = string | number

/** Tên sheet Excel: ≤ 31 ký tự, không chứa : \ / ? * [ ] và không trùng */
function sheetNameFor(name: string, used: Set<string>): string {
  const base =
    name
      .replace(/[:\\/?*[\]]/g, "-")
      .trim()
      .slice(0, 31) || "Sheet"
  let candidate = base
  for (let n = 2; used.has(candidate.toLowerCase()); n++) {
    const suffix = ` (${n})`
    candidate = base.slice(0, 31 - suffix.length) + suffix
  }
  used.add(candidate.toLowerCase())
  return candidate
}

/** Các dòng (kể cả header) của một khoa / tổ */
export function departmentExportRows(
  dept: Department,
  lecturers: Lecturer[]
): Cell[][] {
  const rows: Cell[][] = [[...ASSIGNMENT_EXPORT_HEADERS]]
  // Giữ đúng thứ tự dòng của file đã nhập để dễ đối chiếu với bản gốc
  for (const s of dept.sections) {
    const assigned = getEffectiveAssignment(dept, s).teacher?.trim() ?? ""
    // Tên trong danh sách giảng viên là bản chuẩn (đủ dấu); phân công gõ
    // lệch dấu vẫn ra đúng tên và MSCB
    const lecturer = assigned
      ? findLecturerByName(assigned, lecturers)
      : undefined
    rows.push([
      lecturer?.staffId ?? "",
      lecturer?.name ?? assigned,
      s.day,
      periodRangeToPattern(s.startPeriod, s.endPeriod),
      s.code,
      s.courseName,
      s.group,
      s.capacity,
      s.room,
      weeksLabelToPattern(s.weeksLabel),
      s.language,
      s.department,
    ])
  }
  return rows
}

export function buildAssignmentWorkbook(
  departments: Department[],
  lecturers: Lecturer[]
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const used = new Set<string>()
  for (const dept of departments) {
    const ws = XLSX.utils.aoa_to_sheet(departmentExportRows(dept, lecturers))
    ws["!cols"] = COLUMN_WIDTHS.map((wch) => ({ wch }))
    // MSCB có thể bắt đầu bằng 0 ("003777") — ép kiểu chuỗi để Excel không
    // cắt mất số 0 đầu
    const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1")
    for (let r = 1; r <= range.e.r; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c: 0 })]
      if (cell) {
        cell.t = "s"
        cell.v = String(cell.v)
      }
    }
    XLSX.utils.book_append_sheet(wb, ws, sheetNameFor(dept.name, used))
  }
  return wb
}

/** Thống kê để báo cho người dùng sau khi xuất */
export function summarizeExport(departments: Department[]): {
  rows: number
  assigned: number
} {
  let rows = 0
  let assigned = 0
  for (const dept of departments) {
    for (const s of dept.sections) {
      rows++
      if (getEffectiveAssignment(dept, s).teacher?.trim()) assigned++
    }
  }
  return { rows, assigned }
}

/** Dựng workbook và tải về trình duyệt */
export function downloadAssignmentWorkbook(
  departments: Department[],
  lecturers: Lecturer[],
  fileName = "PhancongGD_ToCM.xlsx"
) {
  const wb = buildAssignmentWorkbook(departments, lecturers)
  XLSX.writeFile(wb, fileName, { compression: true })
}
