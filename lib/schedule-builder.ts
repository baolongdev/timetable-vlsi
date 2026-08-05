import { excelDayToGridDay } from "@/lib/section-day"
import type { Department } from "@/types/department"
import type { Assignment, ImportedSection } from "@/types/import"
import { sectionKey } from "@/types/import"
import type { Schedule } from "@/types/timetable"

export const UNASSIGNED_LABEL = "Chưa phân công"

/**
 * Phân công hiệu lực cho một nhóm: giá trị người dùng chọn trên UI thắng giá
 * trị sẵn có trong file Excel.
 *
 * Trải `...chosen` thay vì dựng literal mới: thêm một thuộc tính phân công
 * (vd. ghi chú, phòng ghi đè) chỉ cần khai báo trong `Assignment` và
 * `ASSIGNMENT_FIELDS` — hàm này không phải sửa, và giá trị đã lưu không bị
 * âm thầm rơi mất khi đọc lại.
 */
export function getEffectiveAssignment(
  dept: Department,
  s: ImportedSection
): Assignment {
  const chosen = dept.assignments[sectionKey(s)]
  return { ...chosen, teacher: chosen?.teacher ?? s.teacher }
}

/**
 * Nguồn sự thật DUY NHẤT để chuyển `ImportedSection` → `Schedule`.
 *
 * Trước đây trang Thời khóa biểu và trang Môn học mỗi nơi tự dựng một kiểu
 * với `id` khác nhau, rồi phải dùng regex cắt hậu tố số để suy ngược ra key
 * phân công. Nay `sectionKey` đi kèm ngay trong object.
 */
export function buildDeptSchedules(dept: Department): Schedule[] {
  return dept.sections.map((s, i) => {
    const key = sectionKey(s)
    const teacher = getEffectiveAssignment(dept, s).teacher
    return {
      // Hậu tố index đảm bảo id duy nhất kể cả khi file có hai dòng
      // trùng mã môn + nhóm
      id: `${key}-${i}`,
      sectionKey: key,
      courseCode: s.code,
      courseName: s.courseName,
      lecturer: teacher || UNASSIGNED_LABEL,
      teacher,
      room: s.room,
      /*
       * Excel dùng Thứ 2–8 (8 = CN) → Schedule.day 1–7 (T2–CN).
       * Quy đổi nằm ở một chỗ duy nhất trong lib/section-day.ts.
       *
       * Dữ liệu đã nằm trong Mongo từ trước có thể chứa «Thứ» ngoài 2–8; giữ
       * nguyên phép trừ cũ cho những dòng đó để hành vi không đổi. Cửa chặn
       * là lúc IMPORT: parser từ chối và BÁO CÁO dòng sai thay vì để nó lọt
       * vào rồi biến mất khỏi lưới nhưng vẫn tham gia dò trùng lịch.
       */
      day: excelDayToGridDay(s.day) ?? (s.day >= 2 && s.day <= 8 ? s.day - 1 : 1),
      startPeriod: s.startPeriod,
      endPeriod: s.endPeriod,
      className: s.group,
      capacity: s.capacity,
      weeks: s.weeksLabel,
      language: s.language,
    }
  })
}

/** Tên người đã thực sự được phân công (bỏ nhãn "Chưa phân công") */
export function assignedTeacherOf(s: Schedule): string | null {
  const name = s.teacher?.trim() || s.lecturer?.trim()
  if (!name) return null
  if (name.toLowerCase() === UNASSIGNED_LABEL.toLowerCase()) return null
  return name
}
