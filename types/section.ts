export type SectionLanguage = "V" | "TA"

/**
 * Thứ tự hiển thị trong bộ lọc / picker. Cùng khuôn với `LECTURER_ROLES`
 * (types/lecturer.ts): type để kiểm tra, mảng để render.
 */
export const SECTION_LANGUAGES: SectionLanguage[] = ["V", "TA"]

/**
 * Nhãn đầy đủ cho mã ngôn ngữ trong file Excel.
 *
 * Cột «NN» chỉ chứa "V" / "TA" — đủ ngắn cho bảng nhưng vô nghĩa với người
 * chưa quen. Bộ lọc dùng nhãn dài; bảng vẫn dùng mã ngắn.
 */
export const SECTION_LANGUAGE_LABEL: Record<SectionLanguage, string> = {
  V: "Tiếng Việt",
  TA: "Tiếng Anh",
}

/** "Tiếng Việt (V)" — dùng cho option trong Select */
export function formatSectionLanguage(language: SectionLanguage): string {
  return `${SECTION_LANGUAGE_LABEL[language]} (${language})`
}

export type CourseSection = {
  /** MSMH */
  code: string
  courseName: string
  /** Nhóm — A01, L01, CC01, TN01… */
  group: string
  /** Thứ (2–8, 8 = CN theo file gốc) */
  day: number
  startPeriod: number
  endPeriod: number
  capacity: number
  room: string
  /** Tuần học đã parse, VD "1–7, 9–16" */
  weeksLabel: string
  language: SectionLanguage
}
