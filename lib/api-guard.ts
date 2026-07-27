import "server-only"

import { NextResponse } from "next/server"

import {
  hasDeptPolicyPassword,
  requestHasValidPolicyPassword,
} from "@/lib/dept-policy"
import { hasMongo } from "@/lib/mongo"

/**
 * Gác chung cho MỌI route handler ghi dữ liệu.
 * Trả về `NextResponse` lỗi nếu không được phép; `null` nếu hợp lệ.
 *
 * Thứ tự kiểm tra:
 * 1. Mongo đã cấu hình chưa (503)
 * 2. Server có đặt DEPT_POLICY_PASSWORD chưa — fail closed (503)
 * 3. Request có gửi đúng mật khẩu chưa (401)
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
  if (!requestHasValidPolicyPassword(request.headers)) {
    return NextResponse.json(
      { error: "policy_password_required" },
      { status: 401 }
    )
  }
  return null
}

/** Gác cho route chỉ đọc — chỉ cần Mongo */
export function guardRead(): NextResponse | null {
  if (!hasMongo()) {
    return NextResponse.json({ error: "mongo_not_configured" }, { status: 503 })
  }
  return null
}
