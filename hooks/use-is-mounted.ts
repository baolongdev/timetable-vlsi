"use client"

import * as React from "react"

const subscribe = () => () => {}
const getSnapshot = () => true
const getServerSnapshot = () => false

/**
 * `false` khi render trên server và ở lần render hydrate, `true` sau đó.
 *
 * Dùng cho phần giao diện phụ thuộc trạng thái chỉ có ở client (theme hiện
 * hành, dữ liệu localStorage…). Cách cũ là `useState(false)` +
 * `useEffect(() => setMounted(true))`, tức một lần render thừa cho mỗi
 * component — `useSyncExternalStore` cho cùng kết quả mà không cần effect.
 */
export function useIsMounted(): boolean {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
