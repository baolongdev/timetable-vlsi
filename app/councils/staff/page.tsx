import type { Metadata } from "next"

import { CouncilPeopleView } from "@/components/councils/council-person-view"

export const metadata: Metadata = {
  title: "Lịch hội đồng theo cán bộ",
  description:
    "Danh sách cán bộ tham gia hội đồng bảo vệ — số buổi phải dự và vai trò.",
  alternates: { canonical: "/councils/staff" },
}

export default function CouncilPeoplePage() {
  return <CouncilPeopleView />
}
