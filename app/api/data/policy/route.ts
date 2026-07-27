import { NextRequest, NextResponse } from "next/server"

import { getClientIp, hashClientIp } from "@/lib/client-ip"
import {
  hasDeptPolicyPassword,
  verifyDeptPolicyPassword,
} from "@/lib/dept-policy"
import { rateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

/** Tối đa 8 lần thử / 5 phút / IP — đủ cho người gõ nhầm, chặn brute-force */
const MAX_ATTEMPTS = 8
const WINDOW_MS = 5 * 60_000

/** POST { password } — xác thực mật khẩu quản trị */
export async function POST(request: NextRequest) {
  if (!hasDeptPolicyPassword()) {
    return NextResponse.json(
      { ok: false, error: "policy_password_not_configured" },
      { status: 503 }
    )
  }

  const key = `policy:${hashClientIp(getClientIp(request))}`
  const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS)
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: "too_many_attempts", retryAfter: limit.retryAfter },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    )
  }

  try {
    const body = (await request.json()) as { password?: unknown }
    if (!verifyDeptPolicyPassword(body.password)) {
      return NextResponse.json(
        { ok: false, error: "invalid_password", remaining: limit.remaining },
        { status: 401 }
      )
    }
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { ok: false, error: "bad_request" },
      { status: 400 }
    )
  }
}
