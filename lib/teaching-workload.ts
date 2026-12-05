import { TEACHING_WORKLOAD_RULES } from "@/data/teaching-workload-rules"
import type { Assignment, ImportedSection } from "@/types/import"
import { teacherKey } from "@/lib/vi-text"

export type TeachingComponentType = NonNullable<Assignment["componentType"]>
export type TeachingProgramType = NonNullable<Assignment["programType"]>

export type GroupWorkloadResult = {
  hours: number | null
  componentType: TeachingComponentType | null
  inferredType: boolean
  /** CTĐT dùng để tính (đã chọn tay hoặc gợi ý); null nếu không cần */
  programType: TeachingProgramType | null
  /** CTĐT là gợi ý, chưa được người dùng xác nhận */
  inferredProgram: boolean
  periods: number | null
  studentCount: number | null
  missing: string[]
  explanation: string
  ruleVersion: string
}

export type CourseWorkloadResult = {
  hours: number | null
  readyGroups: number
  totalGroups: number
  inferredGroups: number
  missing: string[]
  ruleVersion: string
}

export type LecturerWorkloadResult = CourseWorkloadResult

/**
 * Gợi ý ban đầu theo TÊN MÔN; người dùng có thể chọn lại ở chi tiết nhóm lớp.
 *
 * KHÔNG suy từ mã nhóm: ở BK, tiền tố nhóm là hệ đào tạo chứ không phải loại
 * giảng dạy — `L01` là lớp thường, `CC` chất lượng cao, `TN` tài năng, `CH`
 * cao học. Cách cũ (`L…`/`TN…` → thí nghiệm) làm gần như mọi lớp lý thuyết bị
 * tính theo công thức TN. Xem docs/teaching-workload/INPUT_INFERENCE.md.
 */
export function suggestComponentType(
  courseName: string
): TeachingComponentType | null {
  const name = courseName.trim().toLowerCase()
  if (!name) return null
  if (/\((tn|th)\)|thí nghiệm|thực hành/.test(name)) return "TN"
  if (/bài tập lớn/.test(name)) return "BTL"
  if (/đồ án/.test(name)) return "DA"
  return "LT"
}

/**
 * Gợi ý CTĐT (ĐH / SĐH) khi người dùng chưa chọn — chỉ ảnh hưởng hệ số K của
 * lớp LT tiếng Việt.
 *
 * - Mã môn có khối số bắt đầu từ 5 trở lên (CO5xxx, CO6xxx…) là môn sau đại
 *   học theo cách đánh mã của BK.
 * - Còn lại mặc định Đại học.
 *
 * Cố ý KHÔNG dùng tiền tố nhóm (kể cả `CH`): quy tắc nghiệp vụ cấm suy hệ số
 * 1,5 từ group prefix. Hiện mọi nhóm CH đều mang mã môn 5xxx nên không mất gì.
 *
 * Đây là suy luận, không phải quy chế: kết quả luôn được đánh dấu "gợi ý" và
 * người dùng chọn tay ở cột CTĐT sẽ ghi đè. Xem docs/teaching-workload/
 * INPUT_INFERENCE.md.
 */
export function suggestProgramType(courseCode: string): TeachingProgramType {
  const digits = courseCode.trim().match(/\d{4}/)
  if (digits && Number(digits[0][0]) >= 5) return "graduate"
  return "undergraduate"
}

/** Parse tuần một cách chặt: nhãn rỗng/không đọc được thì không ước lượng T. */
function countWeeks(label: string): number | null {
  const raw = label.replace(/^Tuần\s*/i, "").trim()
  if (!raw || raw === "—" || raw === "-" || raw.toLowerCase() === "all") {
    return null
  }
  const weeks = new Set<number>()
  for (const part of raw.split(/[,;]/)) {
    const token = part.trim()
    const range = token.match(/^(\d+)\s*[–\-—]\s*(\d+)$/)
    if (range) {
      const start = Number(range[1])
      const end = Number(range[2])
      if (start < 1 || end < 1 || start > 52 || end > 52) return null
      for (
        let week = Math.min(start, end);
        week <= Math.max(start, end);
        week++
      ) {
        weeks.add(week)
      }
      continue
    }
    if (!/^\d+$/.test(token)) return null
    const week = Number(token)
    if (week < 1 || week > 52) return null
    weeks.add(week)
  }
  return weeks.size > 0 ? weeks.size : null
}

function numericHours(
  type: TeachingComponentType,
  periods: number,
  students: number,
  language: ImportedSection["language"],
  programType?: TeachingProgramType | ""
): { hours: number; explanation: string; needsProgram: boolean } {
  const rule = TEACHING_WORKLOAD_RULES
  if (type === "LT") {
    const needsProgram = language === "V" && !programType
    const k =
      language === "TA" || programType === "graduate"
        ? rule.lecture.englishOrGraduateFactor
        : rule.lecture.undergraduateFactor
    const large =
      (periods *
        Math.max(
          0,
          Math.min(students, rule.lecture.largeClassCap) -
            rule.lecture.largeClassStart
        )) /
      rule.lecture.largeClassDivisor
    const productivity =
      (periods * Math.max(0, students - rule.lecture.productivityStart)) /
      rule.lecture.productivityDivisor
    return {
      hours: periods * k + large + productivity,
      explanation: `${periods} × ${k} + ${periods} × max(0, min(${students}, 120) - 40) / 160 + ${periods} × max(0, ${students} - 120) / 120`,
      needsProgram,
    }
  }
  if (type === "BT") {
    const base = periods / rule.exercise.baseDivisor
    const large =
      (periods *
        Math.max(
          0,
          Math.min(students, rule.exercise.largeClassCap) -
            rule.exercise.largeClassStart
        )) /
      rule.exercise.largeClassDivisor
    const productivity =
      (periods * Math.max(0, students - rule.exercise.productivityStart)) /
      rule.exercise.productivityDivisor
    return {
      hours: base + large + productivity,
      explanation: `BT: T/2 + lớp đông + năng suất (T=${periods}, N=${students})`,
      needsProgram: false,
    }
  }
  if (type === "TN") {
    const base = periods / rule.laboratory.baseDivisor
    const large =
      (periods *
        Math.max(
          0,
          Math.min(students, rule.laboratory.largeClassCap) -
            rule.laboratory.largeClassStart
        )) /
      rule.laboratory.largeClassDivisor
    const productivity =
      (periods * Math.max(0, students - rule.laboratory.productivityStart)) /
      rule.laboratory.productivityDivisor
    return {
      hours: base + large + productivity,
      explanation: `TN: T/2 + lớp đông + năng suất (T=${periods}, N=${students})`,
      needsProgram: false,
    }
  }
  if (type === "BTL") {
    const base =
      (periods * Math.min(students, rule.assignment.baseStudentCap)) /
      rule.assignment.baseDivisor
    const large =
      (periods *
        Math.max(
          0,
          Math.min(students, rule.assignment.largeClassCap) -
            rule.assignment.largeClassStart
        )) /
      rule.assignment.largeClassDivisor
    const productivity =
      (periods * Math.max(0, students - rule.assignment.productivityStart)) /
      rule.assignment.productivityDivisor
    return {
      hours: base + large + productivity,
      explanation: `BTL: giờ cơ bản + lớp đông + năng suất (T=${periods}, N=${students})`,
      needsProgram: false,
    }
  }
  const base =
    (periods * Math.min(students, rule.project.baseStudentCap)) /
    rule.project.baseDivisor
  const large =
    (periods *
      Math.max(
        0,
        Math.min(students, rule.project.largeClassCap) -
          rule.project.largeClassStart
      )) /
    rule.project.largeClassDivisor
  const productivity =
    (periods * Math.max(0, students - rule.project.productivityStart)) /
    rule.project.productivityDivisor
  return {
    hours: base + large + productivity,
    explanation: `ĐA: giờ cơ bản + lớp đông + năng suất (T=${periods}, N=${students})`,
    needsProgram: false,
  }
}

export function calculateGroupWorkload(
  rows: ImportedSection[],
  assignment: Assignment
): GroupWorkloadResult {
  const suggested = suggestComponentType(rows[0]?.courseName ?? "")
  const componentType = assignment.componentType || suggested
  const inferredType = !assignment.componentType && Boolean(suggested)
  const missing: string[] = []
  const studentValues = [...new Set(rows.map((row) => row.capacity))]
  const languageValues = [...new Set(rows.map((row) => row.language))]
  const weeksCounts = rows.map((row) => countWeeks(row.weeksLabel))

  if (!componentType) missing.push("chưa chọn loại giảng dạy")
  if (
    studentValues.length !== 1 ||
    !Number.isFinite(studentValues[0]) ||
    studentValues[0] <= 0
  ) {
    missing.push("thiếu hoặc không thống nhất sĩ số")
  }
  if (languageValues.length !== 1) missing.push("ngôn ngữ không thống nhất")
  if (weeksCounts.some((count) => count === null))
    missing.push("thiếu lịch tuần")

  const periods = weeksCounts.every((count) => count !== null)
    ? rows.reduce(
        (sum, row, index) =>
          sum +
          (weeksCounts[index] ?? 0) *
            Math.max(0, row.endPeriod - row.startPeriod + 1),
        0
      )
    : null
  const studentCount = studentValues.length === 1 ? studentValues[0] : null

  if (
    !componentType ||
    periods === null ||
    studentCount === null ||
    missing.length > 0
  ) {
    return {
      hours: null,
      componentType: componentType || null,
      inferredType,
      programType: null,
      inferredProgram: false,
      periods,
      studentCount,
      missing,
      explanation: missing.join("; "),
      ruleVersion: TEACHING_WORKLOAD_RULES.version,
    }
  }

  // CTĐT chỉ quyết định hệ số của LT tiếng Việt; các trường hợp khác bỏ qua
  const needsProgram = componentType === "LT" && languageValues[0] === "V"
  const inferredProgram = needsProgram && !assignment.programType
  const programType = needsProgram
    ? assignment.programType || suggestProgramType(rows[0]?.code ?? "")
    : null

  const result = numericHours(
    componentType,
    periods,
    studentCount,
    languageValues[0],
    programType ?? undefined
  )
  if (result.needsProgram) missing.push("chưa xác định ĐH/SĐH")
  return {
    hours: missing.length > 0 ? null : result.hours,
    componentType,
    inferredType,
    programType,
    inferredProgram,
    periods,
    studentCount,
    missing,
    explanation:
      missing.length > 0
        ? `${result.explanation}\nThiếu: ${missing.join(", ")}`
        : result.explanation,
    ruleVersion: TEACHING_WORKLOAD_RULES.version,
  }
}

export function calculateCourseWorkload(
  sections: ImportedSection[],
  assignments: Record<string, Assignment>
): CourseWorkloadResult {
  const groups = new Map<string, ImportedSection[]>()
  for (const section of sections) {
    const key = `${section.code}-${section.group}`
    const group = groups.get(key) ?? []
    group.push(section)
    groups.set(key, group)
  }

  let total = 0
  let readyGroups = 0
  let inferredGroups = 0
  const missing = new Set<string>()
  for (const [key, rows] of groups) {
    const result = calculateGroupWorkload(rows, assignments[key] ?? {})
    if (result.hours === null) {
      for (const reason of result.missing) missing.add(reason)
      continue
    }
    total += result.hours
    readyGroups++
    if (result.inferredType || result.inferredProgram) inferredGroups++
  }

  return {
    hours: readyGroups > 0 ? total : null,
    readyGroups,
    totalGroups: groups.size,
    inferredGroups,
    missing: [...missing],
    ruleVersion: TEACHING_WORKLOAD_RULES.version,
  }
}

/** KPI dự kiến của các nhóm thực sự được giao cho một giảng viên. */
export function calculateLecturerWorkload(
  sections: ImportedSection[],
  assignments: Record<string, Assignment>,
  lecturerName: string
): LecturerWorkloadResult {
  const target = teacherKey(lecturerName)
  const groups = new Map<string, ImportedSection[]>()
  for (const section of sections) {
    const key = `${section.code}-${section.group}`
    const rows = groups.get(key) ?? []
    rows.push(section)
    groups.set(key, rows)
  }

  let hours = 0
  let readyGroups = 0
  let totalGroups = 0
  let inferredGroups = 0
  const missing = new Set<string>()
  for (const [key, rows] of groups) {
    const assignment = assignments[key] ?? {}
    const importedTeachers = [
      ...new Set(
        rows
          .map((row) => row.teacher?.trim())
          .filter((name): name is string => Boolean(name))
      ),
    ]
    // Giống getEffectiveAssignment: teacher === "" nghĩa là ĐÃ BỎ phân công,
    // không được rơi về giảng viên trong file import (nếu không KPI vẫn cộng
    // cho người đã bị gỡ khỏi nhóm).
    const assigned = assignment.teacher
    const teachers =
      assigned != null
        ? assigned.trim()
          ? [assigned.trim()]
          : []
        : importedTeachers
    if (!teachers.some((name) => teacherKey(name) === target)) continue
    totalGroups++
    if (teachers.length > 1) {
      missing.add("nhóm có nhiều giảng viên, chưa xác định tỷ lệ chia KPI")
      continue
    }
    const result = calculateGroupWorkload(rows, assignment)
    if (result.hours === null) {
      for (const reason of result.missing) missing.add(reason)
      continue
    }
    hours += result.hours
    readyGroups++
    if (result.inferredType || result.inferredProgram) inferredGroups++
  }

  return {
    hours: totalGroups === 0 ? 0 : readyGroups > 0 ? hours : null,
    readyGroups,
    totalGroups,
    inferredGroups,
    missing: [...missing],
    ruleVersion: TEACHING_WORKLOAD_RULES.version,
  }
}
