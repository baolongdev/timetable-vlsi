import * as XLSX from "xlsx"

import {
  canonicalHeader,
  cellAt,
  findHeaderRow,
  type ColumnIndex,
} from "@/lib/import/column-map"
import { excelDayToGridDay } from "@/lib/section-day"
import { parsePeriodPattern, parseWeeksPattern } from "@/lib/section-format"
import type { ImportedSection } from "@/types/import"
import type { ImportIssue, SheetStatus } from "@/types/import-report"
import type { SectionLanguage } from "@/types/section"

export type WorkbookSheetInfo = {
  name: string
  /** Số dòng nhóm lớp đọc được */
  rowCount: number
  /** Số dòng bị bỏ vì dữ liệu không hợp lệ */
  skippedCount: number
  status: SheetStatus
  /** Chỉ có khi status = "header-mismatch" */
  missingColumns?: string[]
  /** Các tên cột thực sự đọc được — giúp người dùng đối chiếu */
  foundColumns?: string[]
  /** Chi tiết từng dòng bị bỏ (giới hạn để không phình bộ nhớ) */
  issues: ImportIssue[]
}

export type ParsedWorkbook = {
  wb: XLSX.WorkBook
  /** Mọi sheet đã xét — kể cả sheet không đọc được, để giải thích lý do */
  sheets: WorkbookSheetInfo[]
  /**
   * Kết quả parse theo tên sheet, điền sẵn lúc đọc file. Không có cache thì
   * mỗi sheet bị parse hai lần: một lần đếm số dòng cho danh sách chọn, một
   * lần nữa khi người dùng chọn sheet.
   */
  bySheet: Map<string, ImportedSection[]>
}

/** Không giữ vô hạn issue cho một sheet lỗi nặng */
const MAX_ISSUES_PER_SHEET = 50

type SheetParse = {
  sections: ImportedSection[]
  info: Omit<WorkbookSheetInfo, "name">
}

function parseRow(
  row: unknown[],
  index: ColumnIndex,
  sheetName: string,
  excelRow: number,
  issues: ImportIssue[]
): ImportedSection | null {
  const push = (issue: ImportIssue) => {
    if (issues.length < MAX_ISSUES_PER_SHEET) issues.push(issue)
  }

  const code = cellAt(row, index, "code")
  const group = cellAt(row, index, "group")
  const dayRaw = cellAt(row, index, "day")
  const periodPattern = cellAt(row, index, "periodPattern")

  // Dòng trống hoàn toàn: bỏ im lặng, đó là khoảng trắng cuối sheet
  if (!code && !group && !dayRaw && !periodPattern) return null

  if (!code || !group) {
    push({
      row: excelRow,
      code: "missing-required",
      column: canonicalHeader(!code ? "code" : "group"),
      raw: !code ? code : group,
    })
    return null
  }

  const dayNum = Number(dayRaw)
  const gridDay = Number.isFinite(dayNum) ? excelDayToGridDay(dayNum) : null
  if (gridDay === null) {
    push({
      row: excelRow,
      code: "bad-day",
      column: canonicalHeader("day"),
      raw: dayRaw,
    })
    return null
  }

  const periods = parsePeriodPattern(periodPattern)
  if (!periods) {
    push({
      row: excelRow,
      code: "bad-period-pattern",
      column: canonicalHeader("periodPattern"),
      raw: periodPattern,
    })
    return null
  }

  const weeksPattern = cellAt(row, index, "weeksPattern")
  const language = cellAt(row, index, "language")
  const capacity = cellAt(row, index, "capacity")

  return {
    lead: cellAt(row, index, "lead") || undefined,
    teacher: cellAt(row, index, "teacher") || undefined,
    // Giữ nguyên quy ước Excel 2–8 trong ImportedSection; việc quy đổi sang
    // ngày lưới nằm ở lib/schedule-builder.ts qua excelDayToGridDay
    day: dayNum,
    startPeriod: periods.start,
    endPeriod: periods.end,
    code,
    courseName: cellAt(row, index, "courseName"),
    group,
    capacity: Number(capacity) || 0,
    room: cellAt(row, index, "room"),
    weeksLabel: weeksPattern ? parseWeeksPattern(weeksPattern) : "—",
    language: (language === "TA" ? "TA" : "V") as SectionLanguage,
    department: cellAt(row, index, "department"),
    sheet: sheetName,
  }
}

function parseSheet(wb: XLSX.WorkBook, sheetName: string): SheetParse {
  const sheet = wb.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
  })

  const { rowIndex, result } = findHeaderRow(rows)
  if (!result.ok) {
    return {
      sections: [],
      info: {
        rowCount: 0,
        skippedCount: 0,
        status: "header-mismatch",
        missingColumns: result.missing,
        foundColumns: result.found,
        issues: [],
      },
    }
  }

  const issues: ImportIssue[] = []
  const sections: ImportedSection[] = []
  for (let r = rowIndex + 1; r < rows.length; r++) {
    const row = rows[r]
    if (!Array.isArray(row)) continue
    // +1 vì Excel đánh số dòng từ 1
    const parsed = parseRow(row, result.index, sheetName, r + 1, issues)
    if (parsed) sections.push(parsed)
  }

  return {
    sections,
    info: {
      rowCount: sections.length,
      skippedCount: issues.length,
      status: issues.length > 0 ? "partial" : "ok",
      issues,
    },
  }
}

/**
 * Đọc workbook và liệt kê MỌI sheet kèm trạng thái.
 *
 * Sheet không đủ cột bắt buộc vẫn được giữ lại với `status:
 * "header-mismatch"` và danh sách cột thiếu — nhờ đó giao diện nói được
 * «thiếu cột: Cán bộ giảng dạy» thay vì chỉ «không tìm thấy sheet hợp lệ».
 */
export function readAssignmentWorkbook(data: ArrayBuffer): ParsedWorkbook {
  const wb = XLSX.read(data, { type: "array" })
  const sheets: WorkbookSheetInfo[] = []
  const bySheet = new Map<string, ImportedSection[]>()

  for (const name of wb.SheetNames) {
    const { sections, info } = parseSheet(wb, name)
    if (sections.length > 0) bySheet.set(name, sections)
    sheets.push({ name, ...info })
  }
  return { wb, sheets, bySheet }
}

/** Các sheet thực sự nhập được (có ít nhất một nhóm lớp) */
export function importableSheets(parsed: ParsedWorkbook): WorkbookSheetInfo[] {
  return parsed.sheets.filter((s) => s.rowCount > 0)
}

/** Parse một sheet đã chọn (lấy từ cache của lần đọc file) */
export function parseWorkbookSheet(
  parsed: ParsedWorkbook,
  sheetName: string
): ImportedSection[] {
  return (
    parsed.bySheet.get(sheetName) ?? parseSheet(parsed.wb, sheetName).sections
  )
}

/** Parse toàn bộ workbook (mọi sheet đọc được) */
export function parseAssignmentWorkbook(data: ArrayBuffer): ImportedSection[] {
  const parsed = readAssignmentWorkbook(data)
  return [...parsed.bySheet.values()].flat()
}
