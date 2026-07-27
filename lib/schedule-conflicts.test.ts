import { describe, expect, it } from "vitest"

import { SEMESTER_WEEK_COUNT } from "@/data/timetable-constants"
import {
  findScheduleConflicts,
  parseWeeksToSet,
  periodsOverlap,
  setsIntersect,
} from "@/lib/schedule-conflicts"
import type { Schedule } from "@/types/timetable"

const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b)

describe("parseWeeksToSet", () => {
  /**
   * Ca quan trọng nhất trong toàn bộ repo.
   *
   * Nhãn không đọc được PHẢI trả về mọi tuần (fail OPEN). Nếu ai đó "sửa"
   * thành trả về Set rỗng, `setsIntersect` sẽ luôn false và mọi xung đột của
   * những nhóm thiếu nhãn tuần biến mất KHÔNG một dấu hiệu nào.
   */
  it.each([
    ["chuỗi rỗng", ""],
    ["gạch ngang dài", "—"],
    ["gạch ngang ngắn", "-"],
    ['từ khoá "all"', "all"],
    ["chữ vô nghĩa", "TBD"],
    ["chỉ dấu phẩy", ",,,"],
    ["null", null],
    ["undefined", undefined],
  ])(
    "nhãn không đọc được phải fail OPEN, không fail closed (%s)",
    (_label, input) => {
      const weeks = parseWeeksToSet(input)
      expect(weeks.size).toBe(SEMESTER_WEEK_COUNT)
      expect(weeks.has(1)).toBe(true)
      expect(weeks.has(SEMESTER_WEEK_COUNT)).toBe(true)
    }
  )

  it("đọc en dash (–) như dấu trừ: '1–7, 9–16'", () => {
    expect(sorted(parseWeeksToSet("1–7, 9–16"))).toEqual([
      1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16,
    ])
  })

  it("bỏ tiền tố 'Tuần'", () => {
    expect(sorted(parseWeeksToSet("Tuần 1-7"))).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it("khoảng ngược '7–1' vẫn cho 1..7", () => {
    expect(sorted(parseWeeksToSet("7–1"))).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it("danh sách rời '2,4,6'", () => {
    expect(sorted(parseWeeksToSet("2,4,6"))).toEqual([2, 4, 6])
  })

  it("weekCount tuỳ biến ảnh hưởng nhánh fail-open", () => {
    expect(parseWeeksToSet("—", 10).size).toBe(10)
  })
})

describe("setsIntersect", () => {
  it("hai học kỳ nửa đầu / nửa sau KHÔNG giao nhau", () => {
    expect(setsIntersect(parseWeeksToSet("1–7"), parseWeeksToSet("9–16"))).toBe(
      false
    )
  })

  it("có giao nhau khi trùng ít nhất một tuần", () => {
    expect(setsIntersect(parseWeeksToSet("1–8"), parseWeeksToSet("8–16"))).toBe(
      true
    )
  })

  it("tập rỗng không giao với bất kỳ tập nào", () => {
    expect(setsIntersect(new Set(), new Set([1]))).toBe(false)
  })
})

describe("periodsOverlap", () => {
  const at = (day: number, startPeriod: number, endPeriod: number) => ({
    day,
    startPeriod,
    endPeriod,
  })

  it("khác thứ thì không bao giờ trùng", () => {
    expect(periodsOverlap(at(1, 2, 4), at(2, 2, 4))).toBe(false)
  })

  it("kề nhau không trùng: 2–4 và 5–7", () => {
    expect(periodsOverlap(at(1, 2, 4), at(1, 5, 7))).toBe(false)
  })

  it("chạm biên là trùng (inclusive): 2–4 và 4–6", () => {
    expect(periodsOverlap(at(1, 2, 4), at(1, 4, 6))).toBe(true)
  })

  it("lồng nhau là trùng: 2–10 chứa 4–6", () => {
    expect(periodsOverlap(at(1, 2, 10), at(1, 4, 6))).toBe(true)
  })
})

function schedule(over: Partial<Schedule> & { id: string }): Schedule {
  return {
    sectionKey: over.id,
    courseCode: "CO1023",
    courseName: "Hệ thống số",
    lecturer: "Chưa phân công",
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

describe("findScheduleConflicts", () => {
  it("cùng giảng viên, trùng tiết, giao tuần → 1 xung đột giảng viên", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "Trần Ngọc Thịnh", room: "H1-101" }),
      schedule({ id: "b", teacher: "Trần Ngọc Thịnh", room: "H2-202" }),
    ])
    expect(idx.counts.lecturer).toBe(1)
    expect(idx.counts.room).toBe(0)
    expect(idx.counts.schedules).toBe(2)
  })

  it("cùng phòng, trùng tiết → 1 xung đột phòng", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "GV A", room: "H1-101" }),
      schedule({ id: "b", teacher: "GV B", room: "H1-101" }),
    ])
    expect(idx.counts.room).toBe(1)
    expect(idx.counts.lecturer).toBe(0)
  })

  it("KHÔNG giao tuần thì không xung đột dù trùng tiết và cùng người", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "GV A", room: "H1-101", weeks: "1–7" }),
      schedule({ id: "b", teacher: "GV A", room: "H1-101", weeks: "9–16" }),
    ])
    expect(idx.conflicts).toHaveLength(0)
  })

  it("nhóm chưa phân công không bị tính là trùng giảng viên", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", room: "H1-101" }),
      schedule({ id: "b", room: "H2-202" }),
    ])
    expect(idx.counts.lecturer).toBe(0)
  })

  it("phòng không hợp lệ ('—') không bị tính là trùng phòng", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "GV A", room: "—" }),
      schedule({ id: "b", teacher: "GV B", room: "—" }),
    ])
    expect(idx.counts.room).toBe(0)
  })

  it("một cặp trùng cả người lẫn phòng → 2 xung đột, 2 nhóm", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "GV A", room: "H1-101" }),
      schedule({ id: "b", teacher: "GV A", room: "H1-101" }),
    ])
    expect(idx.counts.lecturer).toBe(1)
    expect(idx.counts.room).toBe(1)
    expect(idx.counts.schedules).toBe(2)
    expect(idx.byScheduleId.get("a")).toHaveLength(2)
  })

  it("không tự so với chính nó", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "GV A", room: "H1-101" }),
    ])
    expect(idx.conflicts).toHaveLength(0)
  })

  /**
   * THAY ĐỔI HÀNH VI CÓ CHỦ Ý (xem lib/vi-text.ts).
   *
   * Tên trong file Excel thường không dấu, còn danh sách giảng viên có dấu.
   * Trước đây hai cách viết là hai người, nên xung đột thật bị bỏ sót. Test
   * này pin chiều mới: cùng người → phát hiện được.
   */
  it("cùng một người viết lệch dấu VẪN bị phát hiện trùng lịch", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "Le Trong Nhan", room: "H1-101" }),
      schedule({ id: "b", teacher: "Lê Trọng Nhân", room: "H2-202" }),
    ])
    expect(idx.counts.lecturer).toBe(1)
  })

  it("khác hoa thường cũng là cùng một người", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "TRẦN NGỌC THỊNH", room: "H1-101" }),
      schedule({ id: "b", teacher: "Trần Ngọc Thịnh", room: "H2-202" }),
    ])
    expect(idx.counts.lecturer).toBe(1)
  })

  it("hai người thật sự khác nhau vẫn không bị gộp", () => {
    const idx = findScheduleConflicts([
      schedule({ id: "a", teacher: "Trần Ngọc Thịnh", room: "H1-101" }),
      schedule({ id: "b", teacher: "Trần Ngọc Thanh", room: "H2-202" }),
    ])
    expect(idx.counts.lecturer).toBe(0)
  })
})
