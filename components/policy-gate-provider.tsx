"use client"

import * as React from "react"

import { DeptPolicyDialog } from "@/components/dept-policy-dialog"
import { setPolicyUnlockHandler } from "@/lib/policy-gate"

/**
 * Mount một `DeptPolicyDialog` toàn cục và đăng ký nó làm handler mở khóa.
 * `lib/sync-client.ts` gọi `requestPolicyUnlock()` khi API trả 401.
 */
export function PolicyGateProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  /** resolve của promise đang chờ người dùng nhập mật khẩu */
  const resolveRef = React.useRef<((ok: boolean) => void) | null>(null)

  React.useEffect(() => {
    setPolicyUnlockHandler(
      () =>
        new Promise<boolean>((resolve) => {
          resolveRef.current = resolve
          setOpen(true)
        })
    )
    return () => setPolicyUnlockHandler(null)
  }, [])

  const settle = React.useCallback((ok: boolean) => {
    const resolve = resolveRef.current
    resolveRef.current = null
    resolve?.(ok)
  }, [])

  return (
    <>
      {children}
      <DeptPolicyDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          // Đóng bằng Esc / nút Hủy → coi như từ chối
          if (!next) settle(false)
        }}
        title="Cần mật khẩu quản trị"
        description="Thao tác này thay đổi dữ liệu dùng chung. Nhập mật khẩu quản trị một lần cho phiên làm việc này."
        confirmLabel="Mở khóa"
        onVerified={() => settle(true)}
      />
    </>
  )
}
