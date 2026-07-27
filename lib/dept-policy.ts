import "server-only"

import { timingSafeEqual } from "node:crypto"

import { POLICY_PASSWORD_HEADER } from "@/lib/dept-policy-shared"

export { POLICY_PASSWORD_HEADER }

/**
 * Mật khẩu bảo vệ mọi thao tác GHI (thêm/sửa/xóa khoa, phân công, giảng viên).
 *
 * Fail closed: KHÔNG có mật khẩu mặc định. Nếu `DEPT_POLICY_PASSWORD` chưa
 * được set thì mọi request ghi đều bị từ chối — tránh trường hợp deploy
 * production quên biến môi trường và site mở toang.
 */
export function getDeptPolicyPassword(): string | null {
  const fromEnv = process.env.DEPT_POLICY_PASSWORD?.trim()
  return fromEnv || null
}

export function hasDeptPolicyPassword(): boolean {
  return getDeptPolicyPassword() !== null
}

/** So sánh hằng thời gian — không lộ độ dài / vị trí ký tự sai qua timing */
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8")
  const bufB = Buffer.from(b, "utf8")
  // timingSafeEqual ném lỗi nếu khác độ dài → so sánh trên buffer đã pad
  const len = Math.max(bufA.length, bufB.length)
  const padA = Buffer.alloc(len)
  const padB = Buffer.alloc(len)
  bufA.copy(padA)
  bufB.copy(padB)
  return timingSafeEqual(padA, padB) && bufA.length === bufB.length
}

export function verifyDeptPolicyPassword(input: unknown): boolean {
  const expected = getDeptPolicyPassword()
  if (!expected) return false
  if (typeof input !== "string" || input.length === 0) return false
  return safeEqual(input, expected)
}

/** Lấy password từ header request API */
export function readPolicyPasswordFromRequest(headers: Headers): string | null {
  const h = headers.get(POLICY_PASSWORD_HEADER)?.trim()
  return h || null
}

export function requestHasValidPolicyPassword(headers: Headers): boolean {
  return verifyDeptPolicyPassword(readPolicyPasswordFromRequest(headers))
}
