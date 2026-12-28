import { describe, expect, it } from "vitest"

import { sectionToEvent } from "@/lib/calendar-ics"
import { buildInviteEmail, escapeHtml, viDate } from "@/lib/invite-email"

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
