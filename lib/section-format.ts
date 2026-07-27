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
