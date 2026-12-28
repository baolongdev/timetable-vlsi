import { describe, expect, it } from "vitest"

import {
  buildIcs,
  isMonday,
  sectionToEvent,
  sectionsToEvents,
  type CalendarSection,
} from "@/lib/calendar-ics"
import {
  isPlausibleEmail,
  sectionsForLecturer,
  teachersInDepartment,
} from "@/lib/lecturer-calendar"
import type { Department } from "@/types/department"
import type { ImportedSection } from "@/types/import"
import type { Lecturer } from "@/types/lecturer"

/** Thứ Hai tuần 1 dùng cho test */
const START = "2027-01-11"

const SECTION: CalendarSection = {
  deptId: "ktmt",
  deptName: "KTMT",
  code: "CO1025",
  courseName: "Thiết kế Luận lý Với HDL",
  group: "CC01",
  day: 5, // Thứ 5
  startPeriod: 8,
  endPeriod: 9,
  room: "C5-401",
  // Pattern gốc "123--678---2-45678901----"
  weeksLabel: "1–3, 6–8, 12, 14–21",
  capacity: 80,
}

describe("isMonday", () => {
  it("chỉ nhận thứ Hai hợp lệ", () => {
    expect(isMonday("2027-01-11")).toBe(true)
    expect(isMonday("2027-01-12")).toBe(false)
    expect(isMonday("2027-02-30")).toBe(false)
    expect(isMonday("11/01/2027")).toBe(false)
  })
})

describe("sectionToEvent", () => {
  const e = sectionToEvent(SECTION, START, "003777")!

  it("đặt buổi đầu đúng thứ và giờ (tiết 8 = 13:00, hết tiết 9 = 15:00)", () => {
    // Tuần 1, thứ 5 = 11/01 + 3 ngày
    expect(e.start).toBe("20270114T130000")
    expect(e.end).toBe("20270114T150000")
    expect(e.firstDate).toBe("2027-01-14")
  })

  it("lặp từ tuần đầu tới tuần cuối, bỏ đúng các tuần nghỉ", () => {
    expect(e.count).toBe(21)
    expect(e.occurrences).toBe(15)
    expect(e.exdates).toHaveLength(21 - 15)
    // Tuần 4 = 04/02, tuần 5 = 11/02 — nghỉ
    expect(e.exdates.slice(0, 2)).toEqual([
      "20270204T130000",
      "20270211T130000",
    ])
    // Tuần 21 = 11/01 + 140 + 3 ngày
    expect(e.lastDate).toBe("2027-06-03")
  })

  it("chủ nhật (thứ 8) rơi vào ngày cuối tuần", () => {
    const sun = sectionToEvent({ ...SECTION, day: 8 }, START, "x")!
    expect(sun.firstDate).toBe("2027-01-17")
  })

  it("không đoán khi thiếu dữ liệu", () => {
    expect(sectionToEvent({ ...SECTION, weeksLabel: "—" }, START, "x")).toBe(
      null
    )
    expect(sectionToEvent({ ...SECTION, day: 0 }, START, "x")).toBe(null)
    expect(sectionToEvent(SECTION, "không phải ngày", "x")).toBe(null)
  })

  it("UID ổn định theo buổi + người, khác nhau giữa hai người dạy chung", () => {
    expect(sectionToEvent(SECTION, START, "003777")!.uid).toBe(e.uid)
    expect(sectionToEvent(SECTION, START, "004320")!.uid).not.toBe(e.uid)
    expect(e.uid).toMatch(/@timetable-vlsi$/)
  })
})

describe("sectionsToEvents", () => {
  it("bỏ dòng trùng và báo dòng không đặt lịch được", () => {
    const { events, skipped } = sectionsToEvents(
      [SECTION, SECTION, { ...SECTION, group: "L01", weeksLabel: "—" }],
      START,
      "x"
    )
    expect(events).toHaveLength(1)
    expect(skipped).toHaveLength(1)
  })
})

describe("buildIcs", () => {
  const e = sectionToEvent(SECTION, START, "003777")!
  const ics = buildIcs([e], {
    method: "REQUEST",
    organizer: { name: "Giáo vụ KTMT", email: "giaovu@example.edu.vn" },
    attendee: { name: "Lê Trọng Nhân", email: "nhan@example.edu.vn" },
    sequence: 7,
    now: new Date("2026-12-28T03:04:05Z"),
  })
  // Bỏ gập dòng để so nội dung
  const unfolded = ics.replace(/\r\n /g, "")

  it("đúng khung VCALENDAR, CRLF và method", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true)
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true)
    expect(ics).toContain("METHOD:REQUEST\r\n")
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n")
  })

  it("có lặp tuần, tuần nghỉ, múi giờ và người được mời", () => {
    expect(unfolded).toContain("DTSTART;TZID=Asia/Ho_Chi_Minh:20270114T130000")
    expect(unfolded).toContain("RRULE:FREQ=WEEKLY;COUNT=21")
    expect(unfolded).toContain("EXDATE;TZID=Asia/Ho_Chi_Minh:20270204T130000,")
    expect(unfolded).toContain("BEGIN:VTIMEZONE")
    expect(unfolded).toContain("SEQUENCE:7")
    expect(unfolded).toContain("DTSTAMP:20261228T030405Z")
    expect(unfolded).toContain(
      "ATTENDEE;CN=Lê Trọng Nhân;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:nhan@example.edu.vn"
    )
    expect(unfolded).toContain(
      "ORGANIZER;CN=Giáo vụ KTMT:mailto:giaovu@example.edu.vn"
    )
  })

  it("escape dấu phẩy / chấm phẩy / xuống dòng trong văn bản", () => {
    expect(unfolded).toContain(
      "SUMMARY:CO1025 · Thiết kế Luận lý Với HDL (CC01)"
    )
    expect(unfolded).toMatch(
      /DESCRIPTION:Môn: CO1025 — .*\\nNhóm: CC01 · Sĩ số 80\\n/
    )
    expect(unfolded).toContain("Tuần học: 1–3\\, 6–8\\, 12\\, 14–21")
  })

  it("gập mọi dòng về ≤ 75 octet", () => {
    const encoder = new TextEncoder()
    for (const line of ics.split("\r\n")) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    }
  })

  it("PUBLISH không có người mời / người được mời", () => {
    const file = buildIcs([e], { method: "PUBLISH" })
    expect(file).toContain("METHOD:PUBLISH")
    expect(file).not.toContain("ATTENDEE")
    expect(file).not.toContain("ORGANIZER")
  })
})

describe("lecturer-calendar", () => {
  const ROW: ImportedSection = {
    day: SECTION.day,
    startPeriod: SECTION.startPeriod,
    endPeriod: SECTION.endPeriod,
    code: SECTION.code,
    courseName: SECTION.courseName,
    group: SECTION.group,
    capacity: 80,
    room: SECTION.room,
    weeksLabel: SECTION.weeksLabel,
    language: "V",
    department: "",
    sheet: "",
  }
  const DEPT: Department = {
    id: "ktmt",
    name: "KTMT",
    fileName: "",
    uploadedAt: 0,
    sections: [
      { ...ROW, teacher: "Le Trong Nhan", language: "TA" },
      { ...ROW, group: "L01" },
      { ...ROW, group: "L02", teacher: "Người Khác" },
    ],
    // L01 được phân công trên app; L02 bị bỏ phân công
    assignments: {
      "CO1025-L01": { teacher: "Lê Trọng Nhân" },
      "CO1025-L02": { teacher: "" },
    },
  }
  const ROSTER: Lecturer[] = [
    {
      id: "1",
      staffId: "003777",
      name: "Lê Trọng Nhân",
      role: "Tổ trưởng",
      departmentId: "ktmt",
      guestDepartmentIds: [],
      email: "nhan@example.edu.vn",
    },
  ]

  it("gom theo tên không phân biệt dấu, tôn trọng phân công trên app", () => {
    expect(sectionsForLecturer(DEPT, "Lê Trọng Nhân")).toHaveLength(2)
    expect(sectionsForLecturer(DEPT, "Người Khác")).toHaveLength(0)
  })

  it("liệt kê người dạy kèm bản ghi giảng viên", () => {
    const list = teachersInDepartment(DEPT, ROSTER)
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe("Lê Trọng Nhân")
    expect(list[0].lecturer?.email).toBe("nhan@example.edu.vn")
    expect(list[0].sections).toHaveLength(2)
  })

  it("isPlausibleEmail", () => {
    expect(isPlausibleEmail("a@hcmut.edu.vn")).toBe(true)
    expect(isPlausibleEmail("a@b")).toBe(false)
    expect(isPlausibleEmail("a b@c.d")).toBe(false)
    expect(isPlausibleEmail(undefined)).toBe(false)
  })
})
