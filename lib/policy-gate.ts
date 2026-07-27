"use client"

/**
 * Cổng mở khóa quyền ghi.
 *
 * Mọi thao tác ghi đều cần mật khẩu quản trị. Thay vì bắt người dùng nhập
 * trước, client cứ gửi request; khi server trả 401 thì gọi
 * `requestPolicyUnlock()` để bật dialog nhập mật khẩu rồi thử lại đúng một
 * lần. Người dùng vì thế chỉ bị hỏi đúng lúc họ thực sự sửa dữ liệu, và
 * chỉ một lần cho mỗi phiên.
 */
type UnlockHandler = () => Promise<boolean>

let handler: UnlockHandler | null = null
/** Nhiều request 401 cùng lúc chỉ mở MỘT dialog */
let pending: Promise<boolean> | null = null

/** PolicyGateProvider gọi khi mount / unmount */
export function setPolicyUnlockHandler(fn: UnlockHandler | null) {
  handler = fn
}

/** @returns true nếu người dùng nhập đúng mật khẩu */
export function requestPolicyUnlock(): Promise<boolean> {
  if (!handler) return Promise.resolve(false)
  if (!pending) {
    pending = handler().finally(() => {
      pending = null
    })
  }
  return pending
}
