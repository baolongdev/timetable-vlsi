/**
 * Parser file Excel lịch bảo vệ đồ án / khóa luận.
 *
 * Kiến trúc:
 * 1. `findHeaderRowWith()` — quét N dòng đầu tìm hàng header (hỗ trợ file
 *    có STT / dòng trống ở đầu).
 * 2. `resolveColumnsWith()` — ánh xạ tên cột qua alias (tiếng Việt, không
 *    dấu, viết hoa) → chỉ số cột thực tế. Hỗ trợ file cột bị hoán vị hoặc
 *    thêm cột STT.
 * 3. `readCouncilWorkbook()` — mỗi row → `parsePerson()` / `parseStudents()`,
 *    nhóm theo (tên hội đồng + ngày + giờ + phòng) thành `Council[]`.
 * 4. `mergeCouncils()` — gỡ duplicate cùng ngày phòng giữa nhiều sheet.
 */
import * as XLSX from "xlsx"

import { excelFractionToTime, excelSerialToISODate } from "@/lib/excel-date"
import {
  canonicalHeaderOf,
  cellAt,
  findHeaderRowWith,
  type ColumnIndex,
  type ColumnSchema,
} from "@/lib/import/column-map"
import { slugifyVi } from "@/lib/vi-text"
import type {
  Council,
  CouncilKind,
  CouncilPerson,
  CouncilStudent,
  CouncilTopic,
} from "@/types/council"
import type { ImportIssue, SheetStatus } from "@/types/import-report"

/**
 * Đọc file «Lịch HĐ ĐATN-ĐACN-ĐAMH».
 *
 * File liệt kê theo ĐỀ TÀI: mỗi dòng một đề tài, thông tin hội đồng (tên,
 * ngày, giờ, phòng, chủ tịch, thư ký, uỷ viên) lặp lại y hệt ở mọi dòng của
 * cùng một hội đồng. Parser gom ngược lại thành `Council` để giao diện và bộ
 * dò trùng làm việc trên đơn vị đúng là "một buổi bảo vệ".
 *
 * Cột được phân giải theo TÊN header qua `lib/import/column-map.ts` — cùng cơ
 * chế với file phân công giảng dạy, nên chèn/đổi thứ tự cột không làm hỏng.
 */
export type CouncilField =
  | "name"
  | "campus"
  | "room"
  | "date"
  | "startTime"
  | "topicCode"
  | "topicTitle"
  | "supervisors"
  | "students"
  | "reviewer"
  | "chair"
  | "secretary"
  | "member"
  | "major"
  | "language"
  | "note"

/**
 * Hai sheet lịch chi tiết đặt tên vài cột khác nhau — ĐATN dùng «Phản biện
 * hiện tại» và «HĐ Ngành_CTĐT», ĐACN dùng «Phản biện_Tempt» và «Ngành_CTĐT».
 * Gom hết vào alias nên chỉ cần MỘT schema cho cả hai.
 */
export const COUNCIL_ALIASES: Record<CouncilField, string[]> = {
  name: ["Tên HĐ", "Tên hội đồng", "Hội đồng"],
  campus: ["Cơ sở bảo vệ", "Cơ sở"],
  room: ["Phòng", "Phòng bảo vệ"],
  date: ["Ngày", "Ngày bảo vệ"],
  startTime: ["Giờ bắt đầu", "Giờ"],
  topicCode: ["Mã đồ án", "Mã ĐA"],
  topicTitle: ["Tên đồ án", "Tên ĐA"],
  supervisors: ["Tập thể hướng dẫn", "Giảng viên hướng dẫn", "GVHD"],
  students: ["Sinh viên thực hiện", "Sinh viên"],
  reviewer: ["Phản biện hiện tại", "Phản biện_Tempt", "Phản biện"],
  chair: ["Chủ tịch dự kiến (MSCB)", "Chủ tịch"],
  secretary: ["Thư ký dự kiến (MSCB)", "Thư ký"],
  member: ["Ủy viên 1 (MSCB)", "Uỷ viên 1 (MSCB)", "Ủy viên", "Uỷ viên"],
  major: ["HĐ Ngành_CTĐT", "Ngành_CTĐT", "Ngành"],
  language: ["Ngôn ngữ bảo vệ", "Ngôn ngữ"],
  note: ["Ghi chú"],
}

/**
 * Thiếu những cột này thì không dựng nổi một buổi bảo vệ có nghĩa.
 * `chair`/`secretary`/`member` KHÔNG bắt buộc: file có thể chưa phân công đủ,
 * và một hội đồng thiếu thư ký vẫn đáng hiển thị.
 */
export const COUNCIL_REQUIRED: CouncilField[] = [
  "name",
  "date",
  "startTime",
  "topicCode",
]

export const COUNCIL_SCHEMA: ColumnSchema<CouncilField> = {
  aliases: COUNCIL_ALIASES,
  required: COUNCIL_REQUIRED,
}

const MAX_ISSUES_PER_SHEET = 50

/** `"004318 - TS. Nguyễn Quốc Minh"` → MSCB + phần hiển thị */
const PERSON_RE = /^(\d{4,6})\s*-\s*(.+)$/
/** `"2252377 - NGUYỄN MINH KHÔI (KHMT - CC)"` */
const STUDENT_RE = /^(\d{6,10})\s*-\s*(.+?)\s*\((.+?)\)\s*$/

/**
 * Một ô có thể chứa nhiều người, phân tách bằng xuống dòng.
 * Đã kiểm trên toàn bộ file thật: 1986 ô một người, 138 ô hai người, 3 ô ba
 * người — và 2271/2271 chuỗi đều khớp `PERSON_RE`.
 */
function splitCell(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function parsePerson(raw: string): CouncilPerson | null {
  const m = raw.trim().match(PERSON_RE)
  if (!m) return null
  return { staffId: m[1], display: m[2].trim() }
}

export function parsePeople(raw: string): CouncilPerson[] {
  const out: CouncilPerson[] = []
  const seen = new Set<string>()
  for (const part of splitCell(raw)) {
    const p = parsePerson(part)
    if (!p || seen.has(p.staffId)) continue
    seen.add(p.staffId)
    out.push(p)
  }
  return out
}

export function parseStudents(raw: string): CouncilStudent[] {
  const out: CouncilStudent[] = []
  const seen = new Set<string>()
  for (const part of splitCell(raw)) {
    const m = part.match(STUDENT_RE)
    if (m) {
      const id = m[1]
      if (seen.has(id)) continue
      seen.add(id)
      out.push({ studentId: id, name: m[2].trim(), program: m[3].trim() })
      continue
    }
    // Không khớp khuôn: vẫn giữ lại nguyên văn thay vì bỏ đi im lặng
    out.push({ studentId: "", name: part, program: "" })
  }
  return out
}

/**
 * Suy loại đồ án từ tên hội đồng, rồi mới đến tên sheet.
 *
 * Tên hội đồng đáng tin hơn: sheet `ĐACN-ĐAMHKTMT_Lichchitiet` chứa LẪN cả
 * đồ án chuyên ngành lẫn đồ án môn học, phân biệt được chỉ nhờ tên HĐ.
 */
export function councilKindOf(name: string, sheetName: string): CouncilKind {
  const n = name.toLowerCase()
  if (n.includes("môn học")) return "ĐAMH"
  if (n.includes("chuyên ngành")) return "ĐACN"
  if (n.includes("tốt nghiệp")) return "ĐATN"

  const s = sheetName.toLowerCase()
  if (s.includes("đatn")) return "ĐATN"
  if (s.includes("đamh")) return "ĐAMH"
  if (s.includes("đacn")) return "ĐACN"
  // Sheet ĐATN đặt tên hội đồng kiểu "Hội đồng 10CC Khoa học Máy tính"
  return "ĐATN"
}

/** Khoá gộp: một buổi bảo vệ = tên + ngày + giờ + phòng */
export function councilId(
  name: string,
  date: string,
  time: string,
  room: string
): string {
  return slugifyVi(`${name}-${date}-${time}-${room}`, "hoi-dong")
}

export type CouncilSheetInfo = {
  name: string
  /** Số hội đồng gom được */
  councilCount: number
  /** Số đề tài đọc được */
  topicCount: number
  /** Số dòng bị bỏ */
  skippedCount: number
  status: SheetStatus
  missingColumns?: string[]
  foundColumns?: string[]
  issues: ImportIssue[]
}

export type ParsedCouncilWorkbook = {
  sheets: CouncilSheetInfo[]
  /** Hội đồng theo tên sheet, gom sẵn lúc đọc file */
  bySheet: Map<string, Council[]>
}

type SheetParse = { councils: Council[]; info: Omit<CouncilSheetInfo, "name"> }

function parseSheet(wb: XLSX.WorkBook, sheetName: string): SheetParse {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
    header: 1,
    defval: "",
    // raw: giữ nguyên số serial của ngày/giờ — xem lib/excel-date.ts để biết
    // vì sao KHÔNG dùng cellDates
    raw: true,
  })

  const { rowIndex, result } = findHeaderRowWith(rows, COUNCIL_SCHEMA)
  if (!result.ok) {
    return {
      councils: [],
      info: {
        councilCount: 0,
        topicCount: 0,
        skippedCount: 0,
        status: "header-mismatch",
        missingColumns: result.missing,
        foundColumns: result.found,
        issues: [],
      },
    }
  }

  const index = result.index as ColumnIndex<CouncilField>
  const issues: ImportIssue[] = []
  const push = (i: ImportIssue) => {
    if (issues.length < MAX_ISSUES_PER_SHEET) issues.push(i)
  }
  /** Ô ngày/giờ cần giá trị THÔ, không qua chuẩn hoá chuỗi của cellAt */
  const rawAt = (row: unknown[], field: CouncilField): unknown => {
    const at = index[field]
    return at === undefined ? "" : row[at]
  }

  const byId = new Map<string, Council>()
  let topicCount = 0

  for (let r = rowIndex + 1; r < rows.length; r++) {
    const row = rows[r]
    if (!Array.isArray(row)) continue
    const excelRow = r + 1

    const name = cellAt(row, index, "name")
    const topicCode = cellAt(row, index, "topicCode")
    const dateRaw = rawAt(row, "date")
    const timeRaw = rawAt(row, "startTime")

    // Dòng trống hoàn toàn — khoảng trắng cuối sheet, bỏ im lặng
    if (!name && !topicCode && !dateRaw && !timeRaw) continue

    if (!name || !topicCode) {
      push({
        row: excelRow,
        code: "missing-required",
        column: canonicalHeaderOf(COUNCIL_SCHEMA, !name ? "name" : "topicCode"),
        raw: !name ? name : topicCode,
      })
      continue
    }

    const date = excelSerialToISODate(dateRaw)
    if (!date) {
      push({
        row: excelRow,
        code: "bad-date",
        column: canonicalHeaderOf(COUNCIL_SCHEMA, "date"),
        raw: String(dateRaw ?? ""),
      })
      continue
    }

    const startTime = excelFractionToTime(timeRaw)
    if (!startTime) {
      push({
        row: excelRow,
        code: "bad-time",
        column: canonicalHeaderOf(COUNCIL_SCHEMA, "startTime"),
        raw: String(timeRaw ?? ""),
      })
      continue
    }

    const room = cellAt(row, index, "room")
    const id = councilId(name, date, startTime, room)

    let council = byId.get(id)
    if (!council) {
      council = {
        id,
        name,
        kind: councilKindOf(name, sheetName),
        campus: cellAt(row, index, "campus"),
        room,
        date,
        startTime,
        major: cellAt(row, index, "major"),
        chair: parsePerson(cellAt(row, index, "chair")) ?? undefined,
        secretary: parsePerson(cellAt(row, index, "secretary")) ?? undefined,
        member: parsePerson(cellAt(row, index, "member")) ?? undefined,
        topics: [],
      }
      byId.set(id, council)
    }

    const topic: CouncilTopic = {
      code: topicCode,
      title: cellAt(row, index, "topicTitle"),
      supervisors: parsePeople(cellAt(row, index, "supervisors")),
      students: parseStudents(cellAt(row, index, "students")),
      reviewer: parsePerson(cellAt(row, index, "reviewer")) ?? undefined,
      language: cellAt(row, index, "language"),
      note: cellAt(row, index, "note") || undefined,
    }
    council.topics.push(topic)
    topicCount++
  }

  const councils = [...byId.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      a.name.localeCompare(b.name, "vi")
  )

  return {
    councils,
    info: {
      councilCount: councils.length,
      topicCount,
      skippedCount: issues.length,
      status: issues.length > 0 ? "partial" : "ok",
      issues,
    },
  }
}

/**
 * Đọc workbook và liệt kê MỌI sheet kèm trạng thái — sheet không đủ cột vẫn
 * được giữ lại với danh sách cột thiếu, để giao diện giải thích được lý do
 * thay vì chỉ nói «không tìm thấy sheet hợp lệ».
 */
export function readCouncilWorkbook(data: ArrayBuffer): ParsedCouncilWorkbook {
  const wb = XLSX.read(data, { type: "array" })
  const sheets: CouncilSheetInfo[] = []
  const bySheet = new Map<string, Council[]>()

  for (const name of wb.SheetNames) {
    const { councils, info } = parseSheet(wb, name)
    if (councils.length > 0) bySheet.set(name, councils)
    sheets.push({ name, ...info })
  }
  return { sheets, bySheet }
}

/** Các sheet thực sự nhập được */
export function importableCouncilSheets(
  parsed: ParsedCouncilWorkbook
): CouncilSheetInfo[] {
  return parsed.sheets.filter((s) => s.councilCount > 0)
}

/**
 * Gom hội đồng của nhiều sheet đã chọn thành một danh sách.
 * Trùng id giữa hai sheet (cùng tên + ngày + giờ + phòng) được gộp đề tài.
 */
export function mergeCouncils(groups: Council[][]): Council[] {
  const byId = new Map<string, Council>()
  for (const group of groups) {
    for (const c of group) {
      const existing = byId.get(c.id)
      if (!existing) {
        byId.set(c.id, { ...c, topics: [...c.topics] })
        continue
      }
      const seen = new Set(existing.topics.map((t) => t.code))
      for (const t of c.topics) if (!seen.has(t.code)) existing.topics.push(t)
    }
  }
  return [...byId.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      a.name.localeCompare(b.name, "vi")
  )
}
