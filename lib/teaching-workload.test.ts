import { describe, expect, it } from "vitest"

import {
  calculateGroupWorkload,
  calculateLecturerWorkload,
  suggestComponentType,
  suggestProgramType,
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

describe("suggestProgramType", () => {
  it("môn mã 5xxx trở lên là sau đại học", () => {
    expect(suggestProgramType("CO5075")).toBe("graduate")
    expect(suggestProgramType("CO6013")).toBe("graduate")
  })

  it("môn mã 1xxx–4xxx là đại học", () => {
    expect(suggestProgramType("CO1023")).toBe("undergraduate")
    expect(suggestProgramType("CO4031")).toBe("undergraduate")
  })

  it("mã không đọc được → mặc định đại học", () => {
    expect(suggestProgramType("")).toBe("undergraduate")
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

  it("LT tiếng Việt chưa chọn CTĐT → dùng gợi ý ĐH và đánh dấu là gợi ý", () => {
    const r = calculateGroupWorkload([section()], { componentType: "LT" })
    // 30 × 1 + 30 × 34 / 160
    expect(r.hours).toBeCloseTo(36.375, 6)
    expect(r.programType).toBe("undergraduate")
    expect(r.inferredProgram).toBe(true)
  })

  it("LT tiếng Việt môn cao học (CO5xxx) → gợi ý SĐH, K = 1.5", () => {
    const r = calculateGroupWorkload(
      [section({ code: "CO5075", group: "CH01" })],
      { componentType: "LT" }
    )
    expect(r.programType).toBe("graduate")
    expect(r.hours).toBeCloseTo(51.375, 6)
  })

  it("CTĐT chọn tay ghi đè gợi ý", () => {
    const r = calculateGroupWorkload([section()], {
      componentType: "LT",
      programType: "graduate",
    })
    expect(r.inferredProgram).toBe(false)
    expect(r.hours).toBeCloseTo(51.375, 6)
  })

  it("CTĐT không áp cho lớp tiếng Anh hay loại khác LT", () => {
    const ta = calculateGroupWorkload([section({ language: "TA" })], {
      componentType: "LT",
    })
    expect(ta.programType).toBeNull()
    expect(ta.inferredProgram).toBe(false)
    const bt = calculateGroupWorkload([section()], { componentType: "BT" })
    expect(bt.programType).toBeNull()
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
