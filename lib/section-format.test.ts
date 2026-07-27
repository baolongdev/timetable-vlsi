import { describe, expect, it } from "vitest"

import { parsePeriodPattern, parseWeeksPattern } from "@/lib/section-format"

describe("parseWeeksPattern", () => {
  it("gom tuần liên tiếp thành khoảng, dùng en dash", () => {
    // 25 ký tự: tuần 1-7 có mặt, tuần 8 trống, tuần 9-16 có mặt
    expect(parseWeeksPattern("1234567-90123456---------")).toBe("1–7, 9–16")
  })

  it("pattern toàn gạch → '—'", () => {
    expect(parseWeeksPattern("-".repeat(25))).toBe("—")
  })

  it("chuỗi rỗng → '—'", () => {
    expect(parseWeeksPattern("")).toBe("—")
  })

  it("tuần rời rạc giữ nguyên từng số", () => {
    expect(parseWeeksPattern("-2-4-6-------------------")).toBe("2, 4, 6")
  })

  it("một tuần duy nhất không thành khoảng", () => {
    expect(parseWeeksPattern("1------------------------")).toBe("1")
  })

  it("vị trí quyết định số tuần, không phải ký tự tại đó", () => {
    // Ký tự '5' ở index 0 vẫn là tuần 1 — pattern chỉ mã hoá "có/không"
    expect(parseWeeksPattern("5------------------------")).toBe("1")
  })
})

describe("parsePeriodPattern", () => {
  it("đọc tiết đầu và tiết cuối theo vị trí", () => {
    expect(parsePeriodPattern("-------89012----")).toEqual({
      start: 8,
      end: 12,
    })
  })

  /**
   * Hành vi dễ gây bất ngờ và cần được pin: pattern có LỖ ở giữa vẫn được
   * coi là một khoảng liền mạch từ vị trí đầu tới vị trí cuối. Đây là chủ ý
   * (lưới chỉ vẽ được một khối liền), không phải bug.
   */
  it("pattern có lỗ vẫn cho một khoảng liền: '--3-5--' → 3..5", () => {
    expect(parsePeriodPattern("--3-5--")).toEqual({ start: 3, end: 5 })
  })

  it("một tiết duy nhất: start === end", () => {
    expect(parsePeriodPattern("--3-----")).toEqual({ start: 3, end: 3 })
  })

  it("toàn gạch → null", () => {
    expect(parsePeriodPattern("----------------")).toBeNull()
  })

  it("chuỗi rỗng → null", () => {
    expect(parsePeriodPattern("")).toBeNull()
  })
})
