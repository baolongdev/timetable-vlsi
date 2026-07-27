import { NextRequest, NextResponse } from "next/server"

import { getClientIp, hashClientIp } from "@/lib/client-ip"
import { TOUR_COOKIE_NAME } from "@/lib/onboarding"

/**
 * Lưu IP đã hoàn thành tour trong process (Vercel instance).
 * Kết hợp cookie → lần đầu IP/browser mới sẽ thấy tour.
 */
type TourGlobal = { __vlsiTourDoneIps?: Set<string> }

function getDoneIps(): Set<string> {
  const g = globalThis as TourGlobal
  if (!g.__vlsiTourDoneIps) g.__vlsiTourDoneIps = new Set()
  return g.__vlsiTourDoneIps
}

/** GET: IP/browser này đã xem tour chưa? */
export async function GET(request: NextRequest) {
  const ipHash = hashClientIp(getClientIp(request))
  const cookie = request.cookies.get(TOUR_COOKIE_NAME)?.value
  const alreadyDone = cookie === "1" || getDoneIps().has(ipHash)

  return NextResponse.json({
    showTour: !alreadyDone,
    firstVisit: !alreadyDone,
  })
}

/** POST: đánh dấu đã xem tour (cookie + IP) */
export async function POST(request: NextRequest) {
  getDoneIps().add(hashClientIp(getClientIp(request)))

  const res = NextResponse.json({ ok: true })
  res.cookies.set(TOUR_COOKIE_NAME, "1", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: false,
  })
  return res
}
