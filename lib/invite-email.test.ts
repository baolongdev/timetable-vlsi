import { describe, expect, it } from "vitest"

import { sectionToEvent } from "@/lib/calendar-ics"
import {
  buildInviteEmail,
  buildScheduleEmail,
  escapeHtml,
  viDate,
} from "@/lib/invite-email"

const event = sectionToEvent(
  {
    deptId: "ktmt",
    deptName: "KTMT",
    code: "CO2103",
    courseName: "Mạch điện <điện tử>",
    group: "CC01",
    day: 4,
    startPeriod: 10,
    endPeriod: 11,
    room: "B4-405",
    weeksLabel: "1–7, 9–16",
    capacity: 80,
  },
  "2027-01-11",
  "003777"
)!

describe("buildInviteEmail", () => {
  const mail = buildInviteEmail(event, "Lê Trọng Nhân")

  it("puts the slot in the subject", () => {
    expect(mail.subject).toBe(
      "Lịch dạy CO2103 (CC01) — Thứ Tư 15:00–17:00, phòng B4-405"
    )
  })

  it("lists the key facts in the text part", () => {
    expect(mail.text).toContain("Kính gửi thầy/cô Lê Trọng Nhân,")
    expect(mail.text).toContain("Thời gian: Thứ Tư, 15:00–17:00 (tiết 10–11)")
    expect(mail.text).toContain("Học kỳ: 13/01/2027 → 28/04/2027 · 15 buổi")
    expect(mail.text).toContain("Nghỉ: 03/03")
  })

  it("escapes data inside the HTML", () => {
    expect(mail.html).toContain("Mạch điện &lt;điện tử&gt;")
    expect(mail.html).not.toContain("<điện tử>")
    expect(mail.html.startsWith("<!DOCTYPE html>")).toBe(true)
  })

  it("helpers", () => {
    expect(viDate("2027-01-11")).toBe("11/01/2027")
    expect(escapeHtml(`a&"'`)).toBe("a&amp;&quot;&#39;")
  })
})

describe("buildScheduleEmail", () => {
  const second = sectionToEvent(
    {
      ...event.section,
      code: "CO1025",
      courseName: "Nhập môn",
      group: "L01",
      day: 2,
      startPeriod: 2,
      endPeriod: 4,
      room: "H6-101",
      weeksLabel: "1–15",
    },
    "2027-01-11",
    "003777"
  )!
  const mail = buildScheduleEmail({
    events: [event, second],
    lecturerName: "Lê Trọng Nhân",
    deptName: "KTMT",
    links: {
      download: "https://a/ics?dl=1",
      google: "https://calendar.google.com/x",
    },
  })

  it("summarises and sorts by weekday", () => {
    expect(mail.subject).toBe(
      "Thời khóa biểu giảng dạy KTMT — Lê Trọng Nhân (2 nhóm lớp)"
    )
    expect(mail.text.indexOf("CO1025")).toBeLessThan(
      mail.text.indexOf("CO2103")
    )
    expect(mail.text).toContain("2 nhóm lớp, 30 buổi")
  })

  it("renders both buttons, and none without links", () => {
    expect(mail.html).toContain('href="https://calendar.google.com/x"')
    expect(mail.html).toContain("Tải file .ics")
    const bare = buildScheduleEmail({
      events: [event],
      lecturerName: "A",
      deptName: "B",
      links: { download: null, google: null },
    })
    expect(bare.html).not.toContain("Tải file .ics</a>")
  })
})
