import { initialLecturers } from "@/data/lecturers"
import { teacherKey } from "@/lib/vi-text"
import {
  LECTURER_ROLES,
  type Lecturer,
  type LecturerRole,
} from "@/types/lecturer"

/**
 * Các helper nhận `roster` (danh sách GV hiện hành từ lecturerStore) để
 * GV thêm/sửa trên trang Giảng viên hiện ngay ở mọi picker. Không truyền
 * thì fallback danh sách tĩnh ban đầu.
 *
 * MỌI phép so tên đi qua `teacherKey` (bỏ dấu, hạ chữ thường, gộp khoảng
 * trắng). Tên trong file Excel do người khác gõ nên thường lệch dấu so với
 * danh sách giảng viên; so bằng chuỗi thô khiến cùng một người bị tách thành
 * hai, mất MSCB và mất luôn khả năng phát hiện trùng lịch của người đó.
 */

/** Tra một giảng viên theo họ tên (không phân biệt dấu / hoa thường) */
export function findLecturerByName(
  name: string,
  roster: Lecturer[] = initialLecturers
): Lecturer | undefined {
  const key = teacherKey(name)
  if (!key) return undefined
  return roster.find((l) => teacherKey(l.name) === key)
}

/** Lấy MSCB theo họ tên */
export function getStaffIdByName(
  name: string,
  roster: Lecturer[] = initialLecturers
): string | undefined {
  return findLecturerByName(name, roster)?.staffId
}

/**
 * Hiển thị: "Lê Trọng Nhân · MSCB 3777"
 * Không có mã → chỉ tên.
 */
export function formatLecturerWithStaffId(
  name: string,
  roster: Lecturer[] = initialLecturers
): string {
  const id = getStaffIdByName(name, roster)
  return id ? `${name} · MSCB ${id}` : name
}

export type LecturerRoleGroup = {
  role: LecturerRole | "Khác"
  names: string[]
}

/**
 * Gom danh sách tên GV theo vai trò (Tổ trưởng → … → Thỉnh giảng).
 * Tên không có trong roster (vd. "Chưa phân công") → nhóm "Khác".
 * `onlyIn` nếu truyền: chỉ giữ tên có trong tập đó (filter theo TKB).
 */
export function groupLecturersByRole(
  onlyIn?: Iterable<string>,
  roster: Lecturer[] = initialLecturers
): LecturerRoleGroup[] {
  // Tập lọc so theo khoá, nhưng tên hiển thị giữ nguyên bản gốc
  const allowKeys = onlyIn
    ? new Set([...onlyIn].map((n) => teacherKey(n)))
    : null
  const groups: LecturerRoleGroup[] = []

  for (const role of LECTURER_ROLES) {
    const names = roster
      .filter(
        (l) =>
          l.role === role && (!allowKeys || allowKeys.has(teacherKey(l.name)))
      )
      .map((l) => l.name)
    if (names.length > 0) groups.push({ role, names })
  }

  if (onlyIn) {
    const knownKeys = new Set(roster.map((l) => teacherKey(l.name)))
    /*
     * Tên chỉ có trong TKB mà không có trong roster → nhóm "Khác". Gộp theo
     * khoá để hai cách viết của cùng một người không hiện thành hai dòng.
     */
    const byKey = new Map<string, string>()
    for (const raw of onlyIn) {
      const key = teacherKey(raw)
      if (!key || knownKeys.has(key) || byKey.has(key)) continue
      byKey.set(key, raw)
    }
    const other = [...byKey.values()].sort((a, b) => a.localeCompare(b, "vi"))
    if (other.length > 0) groups.push({ role: "Khác", names: other })
  }

  return groups
}

export function getRoleByName(
  name: string,
  roster: Lecturer[] = initialLecturers
): LecturerRole | undefined {
  return findLecturerByName(name, roster)?.role
}
