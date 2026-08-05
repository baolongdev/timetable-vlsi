import type { Metadata } from "next"

import LandingPage from "@/components/landing-page"

export const metadata: Metadata = {
  title: "Trang chủ",
  description:
    "Schedule Master — Quản lý thời khóa biểu học kỳ Tổ Kỹ thuật Máy tính. Phân công giảng dạy, môn học và lịch bảo vệ đồ án.",
}

export default function HomePage() {
  return <LandingPage />
}
