import type { Metadata } from "next"

import { CouncilPersonView } from "@/components/councils/council-person-view"

export const metadata: Metadata = {
  title: "Lịch bảo vệ cá nhân",
  description:
    "Các buổi bảo vệ của một cán bộ: ngày, giờ, phòng, vai trò và cảnh báo trùng giờ.",
}

export default function CouncilPersonPage() {
  return <CouncilPersonView />
}
