import "server-only"

import { NextResponse } from "next/server"

import {
  hasDeptPolicyPassword,
  requestHasValidPolicyPassword,
} from "@/lib/dept-policy"
import { hasMongo } from "@/lib/mongo"
import { rateLimit } from "@/lib/rate-limit"
import { getClientIp, hashClientIp } from "@/lib/client-ip"

/**
 * Gác chung cho MỌI route handler ghi dữ liệu.
 * Trả về `NextResponse` lỗi nếu không được phép; `null` nếu hợp lệ.
 *
 * Thứ tự kiểm tra:
 * 1. Mongo đã cấu hình chưa (503)
 * 2. Server có đặt DEPT_POLICY_PASSWORD chưa — fail closed (503)
 * 3. Rate limit theo IP (429)
 * 4. Request có gửi đúng mật khẩu chưa (401)
 */
export function guardWrite(request: Request): NextResponse | null {
  if (!hasMongo()) {
    return NextResponse.json({ error: "mongo_not_configured" }, { status: 503 })
  }
  if (!hasDeptPolicyPassword()) {
    return NextResponse.json(
      { error: "policy_password_not_configured" },
      { status: 503 }
    )
  }
  const ip = getClientIp(request as never)
  const key = `write:${hashClientIp(ip)}`
  const rl = rateLimit(key, 60, 60_000)
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited", retryAfter: rl.retryAfter },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    )
  }
  if (!requestHasValidPolicyPassword(request.headers)) {
    return NextResponse.json(
      { error: "policy_password_required" },
      { status: 401 }
    )
  }
  return null
}

/** Gác cho route chỉ đọc — cần Mongo + rate limit */
export function guardRead(request?: Request): NextResponse | null {
  if (!hasMongo()) {
    return NextResponse.json({ error: "mongo_not_configured" }, { status: 503 })
  }
  if (request) {
    const ip = getClientIp(request as never)
    const key = `read:${hashClientIp(ip)}`
    const rl = rateLimit(key, 120, 60_000)
    if (!rl.ok) {
      return NextResponse.json(
        { error: "rate_limited", retryAfter: rl.retryAfter },
        { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
      )
    }
  }
  return null
}
