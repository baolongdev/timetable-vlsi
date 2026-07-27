import { SECTION_LANGUAGES, type SectionLanguage } from "@/types/section"
import type { Schedule, TimetableFilters } from "@/types/timetable"

/**
 * Trạng thái "không lọc gì" — nguồn duy nhất.
 *
 * Trước đây literal này bị nhân bản ở `timetable-view.tsx`
 * (`INITIAL_FILTERS`) và `timetable-toolbar.tsx` (`clearAll`), nên thêm một
 * trường lọc là phải nhớ sửa cả hai — quên một chỗ thì nút «Xóa lọc» âm thầm
 * không reset trường mới.
 *
 * Là hàm chứ không phải hằng: mỗi lời gọi cho một object mới, nên không ai
 * vô tình mutate trạng thái mặc định dùng chung.
 */
export function defaultTimetableFilters(): TimetableFilters {
  return {
    search: "",
    lecturer: "all",
    course: "all",
    room: "all",
    language: "all",
  }
}

/**
 * Bộ lọc / trích danh sách duy nhất cho lưới thời khóa biểu.
 *
 * Mọi hàm đều yêu cầu truyền `data` tường minh. Bản trước để giá trị mặc
 * định là mảng `schedules` dựng sẵn từ file tĩnh, khiến chỉ cần import một
 * hàm lọc là kéo theo toàn bộ data mẫu vào bundle.
 */
export function getUniqueLecturers(data: Schedule[]): string[] {
  return [...new Set(data.map((s) => s.lecturer))].sort((a, b) =>
    a.localeCompare(b, "vi")
  )
}

export function getUniqueCourses(data: Schedule[]): string[] {
  return [
    ...new Set(data.map((s) => `${s.courseCode} — ${s.courseName}`)),
  ].sort((a, b) => a.localeCompare(b, "vi"))
}

export function getUniqueRooms(data: Schedule[]): string[] {
  return [...new Set(data.map((s) => s.room))].sort((a, b) =>
    a.localeCompare(b, "vi")
  )
}

/**
 * Các ngôn ngữ thực sự có trong dữ liệu, theo thứ tự khai báo
 * (`SECTION_LANGUAGES`) chứ không theo thứ tự gặp phải — để danh sách lọc
 * không nhảy chỗ khi đổi khoa.
 */
export function getUniqueLanguages(data: Schedule[]): SectionLanguage[] {
  const present = new Set(data.map((s) => s.language))
  return SECTION_LANGUAGES.filter((l) => present.has(l))
}

export function filterSchedules(
  data: Schedule[],
  filters: TimetableFilters
): Schedule[] {
  const q = filters.search.trim().toLowerCase()

  return data.filter((item) => {
    const matchesSearch =
      !q ||
      item.courseName.toLowerCase().includes(q) ||
      item.courseCode.toLowerCase().includes(q) ||
      item.lecturer.toLowerCase().includes(q) ||
      item.room.toLowerCase().includes(q) ||
      item.className.toLowerCase().includes(q)

    const matchesLecturer =
      !filters.lecturer ||
      filters.lecturer === "all" ||
      item.lecturer === filters.lecturer

    const courseKey = `${item.courseCode} — ${item.courseName}`
    const matchesCourse =
      !filters.course ||
      filters.course === "all" ||
      courseKey === filters.course

    const matchesRoom =
      !filters.room || filters.room === "all" || item.room === filters.room

    const matchesLanguage =
      !filters.language ||
      filters.language === "all" ||
      item.language === filters.language

    return (
      matchesSearch &&
      matchesLecturer &&
      matchesCourse &&
      matchesRoom &&
      matchesLanguage
    )
  })
}
