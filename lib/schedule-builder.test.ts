import { describe, expect, it } from "vitest"

import {
  assignedTeacherOf,
  buildDeptSchedules,
  getEffectiveAssignment,
  UNASSIGNED_LABEL,
} from "@/lib/schedule-builder"
import type { Department } from "@/types/department"
import type { ImportedSection } from "@/types/import"
import type { Schedule } from "@/types/timetable"

function section(over: Partial<ImportedSection> = {}): ImportedSection {
  return {
    day: 2,
    startPeriod: 2,
    endPeriod: 4,
    code: "CO1023",
    courseName: "Hệ thống số",
    group: "L01",
    capacity: 40,
    room: "H1-101",
    weeksLabel: "1–16",
    language: "V",
    department: "KTMT",
    sheet: "KTMT",
    ...over,
  }
}

function dept(over: Partial<Department> = {}): Department {
  return {
    id: "ktmt",
    name: "KTMT",
    fileName: "phancong.xlsx",
    uploadedAt: 0,
    sections: [section()],
    assignments: {},
    ...over,
  }
}

describe("getEffectiveAssignment", () => {
  it("phân công trên UI thắng giá trị trong file Excel", () => {
    const s = section({ teacher: "Từ file" })
    const d = dept({
      sections: [s],
      assignments: { "CO1023-L01": { teacher: "Từ UI" } },
    })
    expect(getEffectiveAssignment(d, s).teacher).toBe("Từ UI")
  })

  it("không có phân công UI thì dùng giá trị từ file", () => {
    const s = section({ teacher: "Từ file" })
    expect(getEffectiveAssignment(dept({ sections: [s] }), s).teacher).toBe(
      "Từ file"
    )
  })

  it("chuỗi rỗng trong UI = bỏ phân công, KHÔNG rơi về file", () => {
    const s = section({ teacher: "Từ file" })
    const d = dept({
      sections: [s],
      assignments: { "CO1023-L01": { teacher: "" } },
    })
    expect(getEffectiveAssignment(d, s).teacher).toBe("")
  })

  /**
   * Bảo vệ khả năng mở rộng: một thuộc tính phân công được thêm sau này (đã
   * nằm trong Mongo) phải đi qua hàm này mà không bị rơi mất.
   */
  it("giữ lại các thuộc tính phân công khác ngoài teacher", () => {
    const s = section()
    const d = dept({
      sections: [s],
      assignments: {
        "CO1023-L01": { teacher: "GV A", note: "phòng đổi" } as never,
      },
    })
    expect(getEffectiveAssignment(d, s)).toMatchObject({
      teacher: "GV A",
      note: "phòng đổi",
    })
  })
})

describe("buildDeptSchedules", () => {
  it("id gồm sectionKey + hậu tố index, sectionKey khớp khoá phân công", () => {
    const rows = buildDeptSchedules(dept())
    expect(rows).toHaveLength(1)
    expect(rows[0].sectionKey).toBe("CO1023-L01")
    expect(rows[0].id).toBe("CO1023-L01-0")
  })

  /**
   * Hai dòng cùng mã môn + nhóm là hợp lệ trong file thật. `id` phải duy
   * nhất, còn `sectionKey` phải TRÙNG nhau (cùng một phân công) — nếu ai đó
   * đổi lược đồ này, mọi phân công đã lưu sẽ mất liên kết trong im lặng.
   */
  it("dòng trùng mã+nhóm: id khác nhau nhưng sectionKey giống nhau", () => {
    const rows = buildDeptSchedules(
      dept({ sections: [section(), section({ room: "H2-202" })] })
    )
    expect(rows.map((r) => r.id)).toEqual(["CO1023-L01-0", "CO1023-L01-1"])
    expect(new Set(rows.map((r) => r.sectionKey)).size).toBe(1)
  })

  it("quy đổi Thứ Excel 2–8 sang ngày lưới 1–7", () => {
    const rows = buildDeptSchedules(
      dept({
        sections: [section({ day: 2 }), section({ day: 8, group: "L02" })],
      })
    )
    expect(rows[0].day).toBe(1)
    expect(rows[1].day).toBe(7)
  })

  it("nhóm chưa phân công mang nhãn 'Chưa phân công' và teacher undefined", () => {
    const rows = buildDeptSchedules(dept())
    expect(rows[0].lecturer).toBe(UNASSIGNED_LABEL)
    expect(rows[0].teacher).toBeUndefined()
  })

  it("khoa rỗng cho mảng rỗng", () => {
    expect(buildDeptSchedules(dept({ sections: [] }))).toEqual([])
  })

  it("mang theo ngôn ngữ giảng dạy (cột NN) để lọc được", () => {
    const rows = buildDeptSchedules(
      dept({
        sections: [
          section({ language: "V" }),
          section({ language: "TA", group: "CC01" }),
        ],
      })
    )
    expect(rows.map((r) => r.language)).toEqual(["V", "TA"])
  })
})

describe("assignedTeacherOf", () => {
  const s = (over: Partial<Schedule>): Schedule =>
    ({ id: "a", sectionKey: "a", lecturer: "", ...over }) as Schedule

  it("nhãn 'Chưa phân công' không phải là người được phân công", () => {
    expect(assignedTeacherOf(s({ lecturer: UNASSIGNED_LABEL }))).toBeNull()
  })

  it("không phân biệt hoa thường khi so nhãn chưa phân công", () => {
    expect(assignedTeacherOf(s({ lecturer: "chưa phân công" }))).toBeNull()
  })

  it("teacher được ưu tiên hơn lecturer", () => {
    expect(assignedTeacherOf(s({ teacher: "GV A", lecturer: "GV B" }))).toBe(
      "GV A"
    )
  })

  it("cắt khoảng trắng hai đầu", () => {
    expect(assignedTeacherOf(s({ teacher: "  GV A  " }))).toBe("GV A")
  })

  it("teacher rỗng thì rơi về lecturer", () => {
    expect(assignedTeacherOf(s({ teacher: "", lecturer: "GV B" }))).toBe("GV B")
  })
})
