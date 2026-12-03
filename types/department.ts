import type { Assignment, ImportedSection } from "@/types/import"

/** Khoa / tổ đã import từ Excel + phân công trên UI */
export type Department = {
  /** slug từ tên hiển thị; cũng là segment của URL */
  id: string
  /** ID cũ để chuyển hướng các URL đã lưu sau khi đổi tên */
  routeAliases?: string[]
  /** Tên khoa / tổ (tên sheet trong file Excel) */
  name: string
  fileName: string
  uploadedAt: number
  sections: ImportedSection[]
  assignments: Record<string, Assignment>
}
