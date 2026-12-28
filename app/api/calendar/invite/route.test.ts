import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Department } from "@/types/department"
import type { ImportedSection } from "@/types/import"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/api-guard", () => ({
  guardRead: () => null,
  guardWrite: () => null,
}))

const sendSchedule = vi.fn(async () => {})
vi.mock("@/lib/mailer", () => ({
  mailConfigured: () => true,
  mailSender: () => ({ name: "Giáo vụ", email: "giaovu@example.edu.vn" }),
  sendSchedule: (...args: unknown[]) => sendSchedule(...(args as [])),
}))

const ROW: ImportedSection = {
  day: 2,
  startPeriod: 2,
  endPeriod: 4,
  code: "CO1025",
  courseName: "Nhập môn",
  group: "L01",
  capacity: 60,
  room: "H6-101",
  weeksLabel: "1–15",
  language: "V",
  department: "",
  sheet: "",
  teacher: "Le Trong Nhan",
}
const DEPT = {
  id: "ktmt",
  name: "KTMT",
  fileName: "",
  uploadedAt: 0,
  sections: [
    ROW,
    { ...ROW, group: "L02", day: 3 },
    { ...ROW, code: "CO2103", group: "CC01", day: 4 },
    { ...ROW, code: "CO3093", group: "L01", day: 5 },
  ],
  assignments: {},
} as unknown as Department
const LECTURER = {
  id: "lec-1",
  name: "Lê Trọng Nhân",
  email: "nhan@example.edu.vn",
  staffId: "003777",
}

vi.mock("@/lib/mongo", () => ({
  loadAllDepartments: async () => [DEPT],
  loadAllLecturers: async () => [LECTURER],
}))

const { POST } = await import("@/app/api/calendar/invite/route")

process.env.CALENDAR_SEND_PASSWORD = "dung-mat-khau"

const post = (lecturerId = "lec-1", password = "dung-mat-khau") =>
  POST(
    new NextRequest("https://x.test/api/calendar/invite", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.0.0.1",
      },
      body: JSON.stringify({
        deptId: "ktmt",
        lecturerId,
        semesterStart: "2027-01-11",
        password,
        // Kiểu cũ — phải bị bỏ qua, không được gửi mỗi môn một mail
        mode: "invites",
      }),
    })
  )

describe("POST /api/calendar/invite", () => {
  beforeEach(() => sendSchedule.mockClear())

  it("rejects a wrong password without sending", async () => {
    const res = await post("lec-1", "sai")
    expect(res.status).toBe(401)
    expect((await res.json()).error).toBe("wrong_password")
    expect(sendSchedule).not.toHaveBeenCalled()
  })

  it("sends exactly ONE email containing every class", async () => {
    const res = await post()
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data).toMatchObject({ ok: true, sent: 1, events: 4 })
    expect(sendSchedule).toHaveBeenCalledTimes(1)
    const mail = (sendSchedule.mock.calls[0] as unknown[])[0] as {
      to: { email: string }
      html: string
      ics: string
    }
    expect(mail.to.email).toBe("nhan@example.edu.vn")
    for (const code of ["CO1025", "CO2103", "CO3093"]) {
      expect(mail.html).toContain(code)
    }
    expect(mail.ics.match(/BEGIN:VEVENT/g)).toHaveLength(4)
  })

  it("refuses to email the same lecturer again right away", async () => {
    const res = await post()
    expect(res.status).toBe(429)
    expect((await res.json()).error).toBe("already_sent_recently")
    expect(sendSchedule).not.toHaveBeenCalled()
  })
})
