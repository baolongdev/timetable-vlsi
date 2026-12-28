import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import {
  calendarFileUrl,
  googleSubscribeUrl,
  signCalendarLink,
  verifyCalendarLink,
} from "@/lib/calendar-link"

const P = { deptId: "ktmt", lecturerId: "lec-1", semesterStart: "2027-01-11" }

describe("calendar links", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("is disabled without a secret", () => {
    vi.stubEnv("CALENDAR_LINK_SECRET", "")
    expect(signCalendarLink(P)).toBeNull()
    expect(verifyCalendarLink(P, "x")).toBe(false)
  })

  it("signs and verifies, rejecting tampered params", () => {
    vi.stubEnv("CALENDAR_LINK_SECRET", "0123456789abcdef0123")
    const t = signCalendarLink(P)!
    expect(t).toHaveLength(32)
    expect(verifyCalendarLink(P, t)).toBe(true)
    expect(verifyCalendarLink({ ...P, lecturerId: "lec-2" }, t)).toBe(false)
    expect(verifyCalendarLink(P, t.slice(0, -1) + "A")).toBe(t.endsWith("A"))
  })

  it("builds file and Google subscribe URLs", () => {
    vi.stubEnv("CALENDAR_LINK_SECRET", "0123456789abcdef0123")
    const url = calendarFileUrl("https://x.vercel.app/", P)!
    expect(url).toMatch(
      /^https:\/\/x\.vercel\.app\/api\/calendar\/ics\?d=ktmt&l=lec-1&s=2027-01-11&t=/
    )
    const g = googleSubscribeUrl(url)
    expect(
      g.startsWith(
        "https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Fx.vercel.app"
      )
    ).toBe(true)
  })
})
