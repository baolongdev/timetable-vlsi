/**
 * Gom các buổi dạy của từng giảng viên trong một khoa / tổ để gửi lịch.
 * Dùng chung cho route gửi mail (server) và dialog gửi lịch (client) để hai
 * bên luôn đếm ra cùng một số buổi.
 */
import type { CalendarSection } from "@/lib/calendar-ics"
import { getEffectiveAssignment } from "@/lib/schedule-builder"
import { teacherKey } from "@/lib/vi-text"
import type { Department } from "@/types/department"
import type { Lecturer } from "@/types/lecturer"

/** Các buổi mà người này đang được phân công trong khoa */
export function sectionsForLecturer(
  dept: Department,
  lecturerName: string
): CalendarSection[] {
  const key = teacherKey(lecturerName)
  if (!key) return []
  return dept.sections
    .filter((s) => {
      const teacher = getEffectiveAssignment(dept, s).teacher?.trim()
      return Boolean(teacher) && teacherKey(teacher!) === key
    })
    .map((s) => ({
      deptId: dept.id,
      deptName: dept.name,
      code: s.code,
      courseName: s.courseName,
      group: s.group,
      day: s.day,
      startPeriod: s.startPeriod,
      endPeriod: s.endPeriod,
      room: s.room,
      weeksLabel: s.weeksLabel,
      capacity: s.capacity,
    }))
}

export type DepartmentTeacher = {
  /** Tên đang dùng trong phân công */
  name: string
  /** Bản ghi trong danh sách giảng viên (null nếu chưa có) */
  lecturer: Lecturer | null
  sections: CalendarSection[]
}

/** Mọi người đang dạy trong khoa, kèm bản ghi giảng viên nếu khớp tên */
export function teachersInDepartment(
  dept: Department,
  roster: Lecturer[]
): DepartmentTeacher[] {
  const names = new Map<string, string>()
  for (const s of dept.sections) {
    const teacher = getEffectiveAssignment(dept, s).teacher?.trim()
    if (teacher && !names.has(teacherKey(teacher))) {
      names.set(teacherKey(teacher), teacher)
    }
  }
  return [...names.entries()]
    .map(([key, name]) => {
      const lecturer = roster.find((l) => teacherKey(l.name) === key) ?? null
      return {
        name: lecturer?.name ?? name,
        lecturer,
        sections: sectionsForLecturer(dept, name),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"))
}

/** Kiểm tra email tối thiểu — đủ chặn lỗi gõ, không thay xác thực thật */
export function isPlausibleEmail(value: string | undefined): value is string {
  return Boolean(value && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(value))
}
