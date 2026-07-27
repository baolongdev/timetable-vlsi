import { describe, expect, it } from "vitest"

import {
  EXCEL_DAY_MAX,
  EXCEL_DAY_MIN,
  excelDayToGridDay,
  gridDayToExcelDay,
} from "@/lib/section-day"

describe("excelDayToGridDay", () => {
  it.each([
    [2, 1],
    [3, 2],
    [4, 3],
    [5, 4],
    [6, 5],
    [7, 6],
    [8, 7],
  ])("Thứ %i (Excel) → ngày %i (lưới)", (excel, grid) => {
    expect(excelDayToGridDay(excel)).toBe(grid)
  })

  it("Chủ nhật là 8 trong Excel, 7 trên lưới", () => {
    expect(excelDayToGridDay(EXCEL_DAY_MAX)).toBe(7)
  })

  /**
   * Trước khi có hàm này, phép `s.day - 1` nằm rải rác cho ra ngày 0 hoặc 8
   * với dữ liệu sai — không hiện ở cột nào trên lưới nhưng VẪN tham gia dò
   * trùng lịch, tạo xung đột trên những nhóm người dùng không thấy được.
   */
  it.each([0, 1, 9, 99, -1])("giá trị ngoài phạm vi (%i) → null", (bad) => {
    expect(excelDayToGridDay(bad)).toBeNull()
  })

  it.each([2.5, NaN, Infinity])("không phải số nguyên (%s) → null", (bad) => {
    expect(excelDayToGridDay(bad)).toBeNull()
  })

  it("phạm vi hợp lệ đúng bằng EXCEL_DAY_MIN..EXCEL_DAY_MAX", () => {
    expect(excelDayToGridDay(EXCEL_DAY_MIN - 1)).toBeNull()
    expect(excelDayToGridDay(EXCEL_DAY_MIN)).not.toBeNull()
    expect(excelDayToGridDay(EXCEL_DAY_MAX)).not.toBeNull()
    expect(excelDayToGridDay(EXCEL_DAY_MAX + 1)).toBeNull()
  })
})

describe("gridDayToExcelDay", () => {
  it("là nghịch đảo của excelDayToGridDay trên toàn phạm vi", () => {
    for (let excel = EXCEL_DAY_MIN; excel <= EXCEL_DAY_MAX; excel++) {
      const grid = excelDayToGridDay(excel)
      expect(grid).not.toBeNull()
      expect(gridDayToExcelDay(grid as number)).toBe(excel)
    }
  })
})
