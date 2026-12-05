import { describe, expect, it } from "vitest"

import {
  calculateGroupWorkload,
  calculateLecturerWorkload,
  suggestComponentType,
} from "@/lib/teaching-workload"
import type { ImportedSection } from "@/types/import"

/** 2 tiết/buổi × 15 tuần (1–7, 9–16) = T 30 */
function section(over: Partial<ImportedSection> = {}): ImportedSection {
  return {
    teacher: "Lê Trọng Nhân",
    day: 3,
    startPeriod: 2,
    endPeriod: 3,
    code: "CO1023",
    courseName: "Hệ thống số",
    group: "L01",
    capacity: 74,
    room: "H6-305",
    weeksLabel: "1–7, 9–16",
    language: "V",
    department: "KTMT",
    sheet: "KTMT",
    ...over,
  }
}

describe("suggestComponentType", () => {
  it("không suy loại từ mã nhóm — L01/TN01/CC01 đều là lớp lý thuyết", () => {
    expect(suggestComponentType("Hệ thống số")).toBe("LT")
    expect(suggestComponentType("Kiến trúc Máy tính")).toBe("LT")
  })

  it("nhận môn thí nghiệm / thực hành theo tên", () => {
    expect(suggestComponentType("Hệ thống số (TN)")).toBe("TN")
    expect(suggestComponentType("Kiến trúc Máy tính (Th)")).toBe("TN")
    expect(suggestComponentType("Thí nghiệm Vật lý")).toBe("TN")
  })

  it("tên rỗng → không gợi ý", () => {
    expect(suggestComponentType("")).toBeNull()
  })
})

describe("calculateGroupWorkload", () => {
  it("LT: ví dụ kiểm chứng trong FORMULA_ANALYSIS — T=30, N=74, K=1.5 → 51.375", () => {
    const r = calculateGroupWorkload([section({ language: "TA" })], {
      componentType: "LT",
    })
    expect(r.periods).toBe(30)
    expect(r.hours).toBeCloseTo(51.375, 6)
  })

  it("LT tiếng Việt phải chọn ĐH/SĐH, không tự đoán hệ số", () => {
    const r = calculateGroupWorkload([section()], { componentType: "LT" })
    expect(r.hours).toBeNull()
    expect(r.missing).toContain("chưa xác định ĐH/SĐH")

    const ug = calculateGroupWorkload([section()], {
      componentType: "LT",
      programType: "undergraduate",
    })
    // 30 × 1 + 30 × 34 / 160
    expect(ug.hours).toBeCloseTo(36.375, 6)
  })

  it("LT lớp rất đông có thêm phần năng suất", () => {
    const r = calculateGroupWorkload([section({ capacity: 150 })], {
      componentType: "LT",
      programType: "undergraduate",
    })
    // 30 + 30 × 80/160 + 30 × 30/120
    expect(r.hours).toBeCloseTo(30 + 15 + 7.5, 6)
  })

  it("BT: T/2 + lớp đông", () => {
    const r = calculateGroupWorkload([section()], { componentType: "BT" })
    // 15 + 30 × 34 / 320
    expect(r.hours).toBeCloseTo(18.1875, 6)
  })

  it("TN: T/2 + lớp đông (15–40) + năng suất (>40)", () => {
    const r = calculateGroupWorkload([section({ capacity: 50 })], {
      componentType: "TN",
    })
    // 15 + 30 × 25/100 + 30 × 10/1200
    expect(r.hours).toBeCloseTo(22.75, 6)
  })

  it("cộng số tiết của mọi buổi trong cùng nhóm", () => {
    const r = calculateGroupWorkload(
      [section(), section({ day: 5, weeksLabel: "1–5" })],
      { componentType: "BT" }
    )
    expect(r.periods).toBe(30 + 10)
  })

  it("thiếu lịch tuần thì không ước lượng", () => {
    const r = calculateGroupWorkload([section({ weeksLabel: "—" })], {
      componentType: "BT",
    })
    expect(r.hours).toBeNull()
    expect(r.missing).toContain("thiếu lịch tuần")
  })
})

describe("calculateLecturerWorkload", () => {
  const sections = [section({ language: "TA" })]

  it("tính cho giảng viên có trong file import", () => {
    const r = calculateLecturerWorkload(
      sections,
      { "CO1023-L01": { componentType: "LT" } },
      "Lê Trọng Nhân"
    )
    expect(r.totalGroups).toBe(1)
    expect(r.hours).toBeCloseTo(51.375, 6)
  })

  it("đã BỎ phân công (teacher rỗng) thì không còn cộng KPI cho người trong file", () => {
    const r = calculateLecturerWorkload(
      sections,
      { "CO1023-L01": { teacher: "", componentType: "LT" } },
      "Lê Trọng Nhân"
    )
    expect(r.totalGroups).toBe(0)
    expect(r.hours).toBe(0)
  })

  it("phân công trên UI ghi đè giảng viên trong file", () => {
    const assignments = {
      "CO1023-L01": { teacher: "Nguyễn Văn A", componentType: "LT" as const },
    }
    expect(
      calculateLecturerWorkload(sections, assignments, "Lê Trọng Nhân")
        .totalGroups
    ).toBe(0)
    expect(
      calculateLecturerWorkload(sections, assignments, "Nguyễn Văn A")
        .totalGroups
    ).toBe(1)
  })
})
