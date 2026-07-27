"use client"

import dynamic from "next/dynamic"

import type { FlowingMenuItem } from "@/components/flowing-menu"
import { HeaderUtilities } from "@/components/layout/header-utilities"
import { Skeleton } from "@/components/ui/skeleton"

// GSAP menu nặng — tải lười với skeleton thay thế
const FlowingMenu = dynamic(
  () => import("@/components/flowing-menu").then((m) => m.FlowingMenu),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full flex-col">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-1 items-center justify-center border-t border-border first:border-t-0"
          >
            <Skeleton className="h-8 w-48" />
          </div>
        ))}
      </div>
    ),
  }
)

/**
 * Menu trang chủ (React Bits FlowingMenu), bảng màu đen trắng khớp phần còn
 * lại của app.
 *
 * Nhãn để tiếng Việt cho khớp toàn bộ giao diện — trước đây là
 * "Departments / Timetable / Courses / Lecturers" giữa một app tiếng Việt.
 * Danh sách này cũng phải khớp menu «Trang» trong `page-menubar.tsx`; thêm
 * một trang mà quên chỗ này thì trang chủ không dẫn tới được.
 */
const menuItems: FlowingMenuItem[] = [
  { link: "/timetable", text: "Thời khóa biểu" },
  { link: "/courses", text: "Môn học" },
  { link: "/lecturers", text: "Giảng viên" },
  { link: "/councils", text: "Lịch hội đồng" },
  { link: "/departments", text: "Quản lý khoa" },
]

export function HomeMenu() {
  return (
    <div className="relative h-dvh w-full">
      <div data-tour="home-menu" className="h-full w-full">
        {/*
          Dùng biến CSS của theme thay vì mã màu cứng. Trang chủ trước đây
          ghim #ffffff/#0a0a0a nên vẫn trắng nguyên khi bật chế độ tối — mà
          giờ ngay trên góc phải đã có nút đổi giao diện, để vậy thì bấm vào
          không thấy gì đổi. Dải marquee đảo ngược nền/chữ nên tự đúng ở cả
          hai chế độ.
        */}
        <FlowingMenu
          items={menuItems}
          speed={12}
          textColor="var(--foreground)"
          bgColor="var(--background)"
          marqueeBgColor="var(--foreground)"
          marqueeTextColor="var(--background)"
          borderColor="var(--border)"
        />
      </div>
      <div className="pointer-events-none absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        {/* Cùng cụm tiện ích với mọi trang khác — trước đây trang chủ thiếu
            nút đổi giao diện, mở app lên là không đổi được sang chế độ tối */}
        <HeaderUtilities className="pointer-events-auto rounded-xl border border-border/80 bg-background/90 p-0.5 shadow-sm backdrop-blur-sm" />
      </div>
    </div>
  )
}
