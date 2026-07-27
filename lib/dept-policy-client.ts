/**
 * Client: nhớ pass trong sessionStorage để gửi header API.
 *
 * Bảo mật: Mật khẩu thô được lưu trong sessionStorage — chỉ sống trong
 * phiên làm việc, không persist qua tắt trình duyệt, và không accessible
 * bởi JS từ domain khác (same-origin policy). Tradeoff: nếu attacker có
 * XSS trên cùng origin thì đọc được password. Ngược lại, giải pháp thay
 * thế (JWT/session token) cần thêm một endpoint server và增加了 độ phức
 * tạp. Với scope hiện tại (app nội bộ Tổ VLSI, ít người dùng), đây là
 * thỏa hiệp hợp lý.
 */

import { POLICY_PASSWORD_HEADER } from "@/lib/dept-policy-shared"

export { POLICY_PASSWORD_HEADER }

const STORAGE_KEY = "vlsi-dept-policy-pass-v1"

export function rememberPolicyPassword(password: string) {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(STORAGE_KEY, password)
  } catch {
    // ignore
  }
}

export function getRememberedPolicyPassword(): string | null {
  if (typeof window === "undefined") return null
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function clearRememberedPolicyPassword() {
  if (typeof window === "undefined") return
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function policyPasswordHeaders(
  password?: string | null
): Record<string, string> {
  const pass = password ?? getRememberedPolicyPassword()
  if (!pass) return {}
  return { [POLICY_PASSWORD_HEADER]: pass }
}

export type PolicyVerifyResult = {
  ok: boolean
  /** Thông báo sẵn sàng hiển thị cho người dùng (chỉ có khi ok = false) */
  message?: string
}

/** Xác thực mật khẩu qua API server */
export async function verifyPolicyPasswordRemote(
  password: string
): Promise<PolicyVerifyResult> {
  try {
    const res = await fetch("/api/data/policy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    })

    if (res.status === 429) {
      const data = (await res.json().catch(() => ({}))) as {
        retryAfter?: number
      }
      const secs = data.retryAfter ?? 60
      const mins = Math.ceil(secs / 60)
      return {
        ok: false,
        message: `Sai quá nhiều lần. Thử lại sau ${mins} phút.`,
      }
    }
    if (res.status === 503) {
      return {
        ok: false,
        message:
          "Máy chủ chưa cấu hình mật khẩu quản trị (DEPT_POLICY_PASSWORD).",
      }
    }
    if (!res.ok) {
      return { ok: false, message: "Mật khẩu không đúng." }
    }

    const data = (await res.json()) as { ok?: boolean }
    if (data.ok) {
      rememberPolicyPassword(password)
      return { ok: true }
    }
    return { ok: false, message: "Mật khẩu không đúng." }
  } catch {
    return { ok: false, message: "Không kết nối được máy chủ." }
  }
}
