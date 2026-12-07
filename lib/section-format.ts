/**
 * Chuyển các "pattern" chuỗi trong file phân công Excel sang nhãn đọc được.
 * Thuần hàm, không phụ thuộc dữ liệu — dùng chung cho parser và giao diện.
 */

/** Pattern tuần `1234567-90123456---------` → "1–7, 9–16" */
export function parseWeeksPattern(pattern: string): string {
  const weeks: number[] = []
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] !== "-") weeks.push(i + 1)
  }
  if (weeks.length === 0) return "—"

  // Gom các tuần liên tiếp thành khoảng
  const ranges: string[] = []
  let start = weeks[0]
  let prev = weeks[0]
  for (let i = 1; i <= weeks.length; i++) {
    const w = weeks[i]
    if (w !== prev + 1) {
      ranges.push(start === prev ? String(start) : `${start}–${prev}`)
      start = w
    }
    prev = w
  }
  return ranges.join(", ")
}

/** Pattern tiết `-------89012----` → { start, end } (vị trí i = tiết i+1) */
export function parsePeriodPattern(
  pattern: string
): { start: number; end: number } | null {
  let start = 0
  let end = 0
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] !== "-") {
      if (start === 0) start = i + 1
      end = i + 1
    }
  }
  return start > 0 ? { start, end } : null
}

// ── Chiều ngược lại: dựng lại pattern để XUẤT file Excel ────────────────
//
// Pattern chỉ mã hoá "có/không" theo vị trí; ký tự tại vị trí i (đếm từ 1)
// trong file gốc luôn là chữ số hàng đơn vị của i (tuần 11 → "1", tiết 10 →
// "0"). Dựng lại theo đúng quy ước đó để file xuất trông giống file của Khoa
// và đọc ngược lại được bằng chính parser của app.

/** Độ dài pattern tuần / tiết trong file phân công của Khoa */
export const WEEKS_PATTERN_LENGTH = 25
export const PERIOD_PATTERN_LENGTH = 16

function patternFrom(positions: Set<number>, length: number): string {
  let out = ""
  for (let i = 1; i <= length; i++) {
    out += positions.has(i) ? String(i % 10) : "-"
  }
  return out
}

/** Nhãn "1–7, 9–16" → danh sách tuần; null nếu nhãn trống / không đọc được */
export function weeksFromLabel(label: string): number[] | null {
  const raw = label.replace(/^Tuần\s*/i, "").trim()
  if (!raw || raw === "—" || raw === "-") return null
  const weeks = new Set<number>()
  for (const part of raw.split(/[,;]/)) {
    const token = part.trim()
    const range = token.match(/^(\d+)\s*[–\-—]\s*(\d+)$/)
    if (range) {
      const a = Number(range[1])
      const b = Number(range[2])
      for (let w = Math.min(a, b); w <= Math.max(a, b); w++) weeks.add(w)
      continue
    }
    if (!/^\d+$/.test(token)) return null
    weeks.add(Number(token))
  }
  const list = [...weeks].filter((w) => w >= 1).sort((a, b) => a - b)
  return list.length > 0 ? list : null
}

/** "1–3, 6–8" → `123--678-----…` (dài tối thiểu 25 ký tự); "" nếu không đọc được */
export function weeksLabelToPattern(label: string): string {
  const weeks = weeksFromLabel(label)
  if (!weeks) return ""
  const length = Math.max(WEEKS_PATTERN_LENGTH, weeks[weeks.length - 1])
  return patternFrom(new Set(weeks), length)
}

/** Tiết 8–12 → `-------89012----` */
export function periodRangeToPattern(start: number, end: number): string {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1) {
    return ""
  }
  const positions = new Set<number>()
  for (let p = start; p <= end; p++) positions.add(p)
  return patternFrom(positions, Math.max(PERIOD_PATTERN_LENGTH, end))
}
