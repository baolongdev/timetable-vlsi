import { describe, expect, it } from "vitest"

import {
  filterSchedules,
  getUniqueCourses,
  getUniqueLanguages,
  getUniqueLecturers,
  getUniqueRooms,
  defaultTimetableFilters,
} from "@/lib/schedule-filters"
import type { SectionLanguage } from "@/types/section"
import type { Schedule, TimetableFilters } from "@/types/timetable"

function schedule(over: Partial<Schedule> & { id: string }): Schedule {
  return {
    sectionKey: over.id,
    courseCode: "CO1023",
    courseName: "Hệ thống số",
    lecturer: "Trần Ngọc Thịnh",
    room: "H1-101",
    day: 1,
    startPeriod: 2,
    endPeriod: 4,
    className: "L01",
    capacity: 40,
    weeks: "1–16",
    language: "V",
    ...over,
  }
}

const DATA: Schedule[] = [
  schedule({ id: "a", language: "V", room: "H1-101" }),
  schedule({
    id: "b",
    language: "TA",
    room: "C5-503",
    className: "CC01",
    lecturer: "Đoàn Minh Vững",
    courseCode: "CO1024",
    courseName: "Hệ thống số (TN)",
  }),
  schedule({
    id: "c",
    language: "V",
    room: "H6-305",
    className: "L02",
    lecturer: "Phạm Kiều Nhật Anh",
  }),
]

const withFilter = (over: Partial<TimetableFilters>): TimetableFilters => ({
  ...defaultTimetableFilters(),
  ...over,
})

describe("defaultTimetableFilters", () => {
  /**
   * Nếu thêm một trường lọc mà quên đưa vào đây, nút «Xóa lọc» sẽ âm thầm
   * không reset trường đó — người dùng bấm xóa mà bảng vẫn bị lọc.
   */
  it("mọi trường đều ở trạng thái không lọc", () => {
    expect(defaultTimetableFilters()).toEqual({
      search: "",
      lecturer: "all",
      course: "all",
      room: "all",
      language: "all",
    })
  })

  it("mặc định không lọc bỏ gì cả", () => {
    expect(filterSchedules(DATA, defaultTimetableFilters())).toHaveLength(3)
  })

  /** Là hàm nên mỗi lần gọi phải cho object mới, không dùng chung tham chiếu */
  it("mỗi lời gọi trả về object riêng biệt", () => {
    expect(defaultTimetableFilters()).not.toBe(defaultTimetableFilters())
  })
})

describe("filterSchedules — từng trường", () => {
  it("lọc theo ngôn ngữ V", () => {
    const out = filterSchedules(DATA, withFilter({ language: "V" }))
    expect(out.map((s) => s.id)).toEqual(["a", "c"])
  })

  it("lọc theo ngôn ngữ TA", () => {
    const out = filterSchedules(DATA, withFilter({ language: "TA" }))
    expect(out.map((s) => s.id)).toEqual(["b"])
  })

  it("language = 'all' không lọc gì", () => {
    expect(filterSchedules(DATA, withFilter({ language: "all" }))).toHaveLength(
      3
    )
  })

  it("language = '' (chuỗi rỗng) cũng coi như không lọc", () => {
    expect(filterSchedules(DATA, withFilter({ language: "" }))).toHaveLength(3)
  })

  it("lọc theo phòng", () => {
    const out = filterSchedules(DATA, withFilter({ room: "C5-503" }))
    expect(out.map((s) => s.id)).toEqual(["b"])
  })

  it("lọc theo giảng viên", () => {
    const out = filterSchedules(
      DATA,
      withFilter({ lecturer: "Phạm Kiều Nhật Anh" })
    )
    expect(out.map((s) => s.id)).toEqual(["c"])
  })

  it("lọc theo môn học dùng khoá 'MÃ — TÊN'", () => {
    const out = filterSchedules(
      DATA,
      withFilter({ course: "CO1024 — Hệ thống số (TN)" })
    )
    expect(out.map((s) => s.id)).toEqual(["b"])
  })

  it.each([
    ["tên môn", "hệ thống số"],
    ["mã môn", "co1024"],
    ["tên giảng viên", "đoàn minh"],
    ["phòng", "c5-503"],
    ["nhóm lớp", "cc01"],
  ])("search khớp %s", (_what, q) => {
    const out = filterSchedules(DATA, withFilter({ search: q }))
    expect(out.length).toBeGreaterThan(0)
  })

  it("search không phân biệt hoa thường và cắt khoảng trắng", () => {
    expect(
      filterSchedules(DATA, withFilter({ search: "  CO1024  " }))
    ).toHaveLength(1)
  })

  it("search không khớp gì → mảng rỗng", () => {
    expect(filterSchedules(DATA, withFilter({ search: "xyz" }))).toEqual([])
  })
})

describe("filterSchedules — kết hợp nhiều trường (AND)", () => {
  it("ngôn ngữ V + phòng H6-305", () => {
    const out = filterSchedules(
      DATA,
      withFilter({ language: "V", room: "H6-305" })
    )
    expect(out.map((s) => s.id)).toEqual(["c"])
  })

  it("hai điều kiện loại trừ nhau → rỗng", () => {
    const out = filterSchedules(
      DATA,
      withFilter({ language: "TA", room: "H6-305" })
    )
    expect(out).toEqual([])
  })

  it("search + ngôn ngữ cùng lúc", () => {
    const out = filterSchedules(
      DATA,
      withFilter({ search: "hệ thống số", language: "TA" })
    )
    expect(out.map((s) => s.id)).toEqual(["b"])
  })
})

describe("getUnique*", () => {
  it("getUniqueLanguages theo thứ tự khai báo, không theo thứ tự gặp", () => {
    // "b" (TA) nằm trước "c" (V) trong DATA nhưng kết quả phải là V trước
    const expected: SectionLanguage[] = ["V", "TA"]
    expect(getUniqueLanguages(DATA)).toEqual(expected)
  })

  it("getUniqueLanguages chỉ trả ngôn ngữ CÓ trong dữ liệu", () => {
    expect(getUniqueLanguages([schedule({ id: "x", language: "TA" })])).toEqual(
      ["TA"]
    )
  })

  it("getUniqueLanguages với mảng rỗng → rỗng", () => {
    expect(getUniqueLanguages([])).toEqual([])
  })

  it("getUniqueRooms loại trùng và sắp theo tiếng Việt", () => {
    expect(getUniqueRooms(DATA)).toEqual(["C5-503", "H1-101", "H6-305"])
  })

  it("getUniqueLecturers loại trùng", () => {
    expect(getUniqueLecturers(DATA)).toHaveLength(3)
  })

  it("getUniqueCourses dùng khoá 'MÃ — TÊN'", () => {
    expect(getUniqueCourses(DATA)).toContain("CO1024 — Hệ thống số (TN)")
  })
})
