import type { Metadata } from "next"

import { CouncilsView } from "@/components/councils/councils-view"

export const metadata: Metadata = {
  title: "Lịch hội đồng",
  description:
    "Lịch hội đồng bảo vệ đồ án tốt nghiệp, chuyên ngành và môn học — theo ngày, phòng và cơ sở, kèm cảnh báo trùng lịch cán bộ.",
  alternates: { canonical: "/councils" },
}

export default function CouncilsPage() {
  return <CouncilsView />
}
