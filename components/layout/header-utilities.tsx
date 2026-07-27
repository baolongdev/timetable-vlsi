"use client"

import { TourHelpButton } from "@/components/onboarding-tour"
import { PresenceHeaderControl } from "@/components/presence-widget"
import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

/**
 * Cụm tiện ích góc phải header: Hướng dẫn · ACLAB TEAM · đổi giao diện.
 *
 * Gom lại vì bộ ba này từng được chép tay ở `page-menubar.tsx` và
 * `departments-view.tsx`, còn trang chủ thì thiếu hẳn nút đổi giao diện —
 * cùng một góc màn hình mà mỗi trang một kiểu. Thêm/bớt một tiện ích về sau
 * chỉ phải sửa ở đây.
 */
export function HeaderUtilities({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      <TourHelpButton />
      <PresenceHeaderControl />
      <span data-tour="theme-toggle" className="inline-flex">
        <ThemeToggle className="transition-opacity duration-150 hover:opacity-80" />
      </span>
    </div>
  )
}
