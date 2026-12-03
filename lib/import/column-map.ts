/**
 * Phân giải cột của một sheet THEO TÊN HEADER, không theo vị trí.
 *
 * Trước đây parser destructure ô theo chỉ số cố định 0..11 và chỉ kiểm tra
 * 4 tên cột có TỒN TẠI ĐÂU ĐÓ trong dòng đầu — hai việc đó không liên quan
 * gì đến nhau. Hệ quả đã kiểm chứng bằng fixture: chèn một cột «Số TC»
 * trước «MMH» thì «Thứ»/«Tiết» vẫn đúng chỗ nên validation lọt, còn mã môn
 * nhận số tín chỉ, nhóm nhận tên môn, phòng nhận sĩ số, và chuỗi phòng
 * "C5-503" được đọc như pattern tuần cho ra "1–2, 4–6" — sai hoàn toàn mà
 * giao diện vẫn báo nhập thành công.
 *
 * Đọc theo tên header khiến: thêm cột = không ảnh hưởng, đổi thứ tự cột =
 * không ảnh hưởng, đổi TÊN cột = lỗi rõ ràng chỉ đúng cột nào thiếu.
 *
 * Cơ chế nhận một `ColumnSchema` làm tham số nên dùng lại được cho MỌI file
 * Excel khác (lịch hội đồng bảo vệ…), không riêng file phân công giảng dạy.
 */

/**
 * Mô tả cột của một loại sheet.
 * @typeParam F liên hiệp tên trường, vd. `"code" | "group" | ...`
 */
export type ColumnSchema<F extends string> = {
  /** Các tên header được chấp nhận cho mỗi trường; phần tử đầu là tên chuẩn */
  aliases: Record<F, string[]>
  /** Thiếu bất kỳ trường nào trong đây thì sheet coi như không đọc được */
  required: readonly F[]
  /** Số dòng đầu sheet được thử làm header (một số file có dòng tiêu đề) */
  headerScanRows?: number
}

/** Số dòng đầu mặc định được thử làm header */
export const HEADER_SCAN_ROWS = 5

export type ColumnIndex<F extends string = ColumnField> = Partial<
  Record<F, number>
>

export type ResolveOk<F extends string = ColumnField> = {
  ok: true
  index: ColumnIndex<F>
}
export type ResolveFail = {
  ok: false
  /** Tên cột (dạng chuẩn, alias đầu tiên) đang thiếu */
  missing: string[]
  /** Các tên cột thực sự đọc được trong dòng — để hiện cho người dùng */
  found: string[]
}

/**
 * Chuẩn hoá một ô header trước khi so: bỏ non-breaking space, hợp nhất
 * Unicode về NFC (tiếng Việt có thể ở dạng tổ hợp), gộp khoảng trắng.
 *
 * Xuống dòng trong ô cũng bị gộp: file thật có header `"\rPhòng"`.
 */
export function normalizeHeaderCell(cell: unknown): string {
  return String(cell ?? "")
    .replace(/ /g, " ")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
}

/** Tên hiển thị chuẩn của một trường = alias đầu tiên */
export function canonicalHeaderOf<F extends string>(
  schema: ColumnSchema<F>,
  field: F
): string {
  return schema.aliases[field][0]
}

/**
 * Dò chỉ số cột từ một dòng header.
 * Khớp không phân biệt hoa thường; alias trùng nhiều cột thì lấy cột đầu.
 */
export function resolveColumnsWith<F extends string>(
  header: unknown[],
  schema: ColumnSchema<F>
): ResolveOk<F> | ResolveFail {
  const cells = header.map(normalizeHeaderCell)
  const lower = cells.map((c) => c.toLowerCase())

  const index: ColumnIndex<F> = {}
  for (const field of Object.keys(schema.aliases) as F[]) {
    for (const alias of schema.aliases[field]) {
      const at = lower.indexOf(alias.toLowerCase())
      if (at !== -1) {
        index[field] = at
        break
      }
    }
  }

  const missing = schema.required
    .filter((f) => index[f] === undefined)
    .map((f) => canonicalHeaderOf(schema, f))
  if (missing.length > 0) {
    return { ok: false, missing, found: cells.filter(Boolean) }
  }
  return { ok: true, index }
}

/**
 * Tìm dòng header trong vài dòng đầu của sheet.
 * @returns dòng khớp đầu tiên, hoặc lần thử "gần đúng nhất" để báo lỗi
 */
export function findHeaderRowWith<F extends string>(
  rows: unknown[][],
  schema: ColumnSchema<F>
): { rowIndex: number; result: ResolveOk<F> | ResolveFail } {
  let best: { rowIndex: number; result: ResolveFail } | null = null

  const limit = Math.min(schema.headerScanRows ?? HEADER_SCAN_ROWS, rows.length)
  for (let r = 0; r < limit; r++) {
    const row = rows[r]
    if (!Array.isArray(row)) continue
    const result = resolveColumnsWith(row, schema)
    if (result.ok) return { rowIndex: r, result }
    // Giữ lần thử thiếu ít cột nhất để thông báo hữu ích nhất
    if (!best || result.missing.length < best.result.missing.length) {
      best = { rowIndex: r, result }
    }
  }

  return (
    best ?? {
      rowIndex: 0,
      result: {
        ok: false,
        missing: schema.required.map((f) => canonicalHeaderOf(schema, f)),
        found: [],
      },
    }
  )
}

/**
 * Chuẩn hoá một ô DỮ LIỆU: bỏ non-breaking space, hợp nhất NFC, gộp khoảng
 * trắng — nhưng GIỮ LẠI ký tự xuống dòng.
 *
 * Khác biệt với `normalizeHeaderCell` là cố ý và quan trọng: nhiều ô chứa
 * DANH SÁCH phân tách bằng xuống dòng ("Tập thể hướng dẫn" có thể có 2–3
 * giảng viên, "Sinh viên thực hiện" có thể có 3 sinh viên). Nếu gộp `\n`
 * thành khoảng trắng thì cả danh sách dính thành một chuỗi và mọi phần tử
 * sau phần tử đầu biến mất — trên file lịch hội đồng thật là 141 ô bị ảnh
 * hưởng, mất im lặng.
 */
export function normalizeCellText(cell: unknown): string {
  return String(cell ?? "")
    .replace(/ /g, " ")
    .normalize("NFC")
    .split(/\r?\n/)
    .map((line) => line.replace(/[^\S\n]+/g, " ").trim())
    .join("\n")
    .trim()
}

/** Đọc một ô theo trường đã phân giải; trường thiếu → chuỗi rỗng */
export function cellAt<F extends string>(
  row: unknown[],
  index: ColumnIndex<F>,
  field: F
): string {
  const at = index[field]
  if (at === undefined) return ""
  return normalizeCellText(row[at])
}

// ── Schema của file phân công giảng dạy ────────────────────────────────
//
// Giữ nguyên các export không tham số bên dưới để parser cũ và test của nó
// không phải đổi một dòng nào.

export type ColumnField =
  | "lead"
  | "teacher"
  | "day"
  | "periodPattern"
  | "code"
  | "courseName"
  | "group"
  | "capacity"
  | "room"
  | "weeksPattern"
  | "language"
  | "department"

/**
 * Các tên header được chấp nhận cho mỗi trường. Thêm một biến thể tên cột
 * chỉ là thêm một chuỗi vào đây.
 */
export const COLUMN_ALIASES: Record<ColumnField, string[]> = {
  lead: ["Cán bộ phụ trách", "CB phụ trách", "CBPT"],
  teacher: [
    "Cán bộ giảng dạy",
    "Họ và tên CB",
    "Họ tên CB",
    "CB giảng dạy",
    "CBGD",
    "Giảng viên",
  ],
  day: ["Thứ"],
  periodPattern: ["Tiết", "Tiết học"],
  code: ["MMH", "MSMH", "Mã môn học", "Mã MH"],
  courseName: ["Tên môn học", "Tên MH", "Môn học"],
  group: ["Nhóm", "Nhóm lớp", "Nhóm-Tổ"],
  capacity: ["Sĩ số", "SL", "Số lượng"],
  room: ["Phòng", "Phòng học"],
  weeksPattern: ["Tuần học", "Lịch học (tuần)", "Tuần"],
  language: ["NN", "Ngôn ngữ"],
  department: ["Tổ chuyên môn", "Tổ", "Bộ môn"],
}

/**
 * Không có những cột này thì không thể dựng được một nhóm lớp.
 * `courseName`, `room`, `capacity`… thiếu thì chỉ mất thông tin hiển thị.
 */
export const REQUIRED_FIELDS: ColumnField[] = [
  "teacher",
  "day",
  "periodPattern",
  "code",
  "group",
]

export const ASSIGNMENT_SCHEMA: ColumnSchema<ColumnField> = {
  aliases: COLUMN_ALIASES,
  required: REQUIRED_FIELDS,
}

export function canonicalHeader(field: ColumnField): string {
  return canonicalHeaderOf(ASSIGNMENT_SCHEMA, field)
}

export function resolveColumns(
  header: unknown[]
): ResolveOk<ColumnField> | ResolveFail {
  return resolveColumnsWith(header, ASSIGNMENT_SCHEMA)
}

export function findHeaderRow(rows: unknown[][]): {
  rowIndex: number
  result: ResolveOk<ColumnField> | ResolveFail
} {
  return findHeaderRowWith(rows, ASSIGNMENT_SCHEMA)
}
