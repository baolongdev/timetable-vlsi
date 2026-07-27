/**
 * Quy đổi cột «Thứ» của file Excel sang chỉ số ngày của lưới.
 *
 * File phân công dùng quy ước 2–8 (2 = Thứ 2 … 8 = Chủ nhật), còn lưới dùng
 * 1–7 (1 = Thứ 2 … 7 = CN, khớp `DAYS` trong data/timetable-constants.ts).
 * Phép trừ `s.day - 1` trước đây nằm rải rác và im lặng cho ra ngày 0 hoặc 8
 * khi gặp dữ liệu sai — những ngày đó không hiện ở cột nào trên lưới nhưng
 * vẫn tham gia dò trùng lịch.
 */
export const EXCEL_DAY_MIN = 2
export const EXCEL_DAY_MAX = 8

/** @returns 1–7, hoặc `null` nếu giá trị nằm ngoài 2–8 */
export function excelDayToGridDay(excelDay: number): number | null {
  if (!Number.isInteger(excelDay)) return null
  if (excelDay < EXCEL_DAY_MIN || excelDay > EXCEL_DAY_MAX) return null
  return excelDay - 1
}

/** Nghịch đảo của `excelDayToGridDay` (dùng khi xuất file) */
export function gridDayToExcelDay(gridDay: number): number {
  return gridDay + 1
}
