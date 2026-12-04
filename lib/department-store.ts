"use client"

import { appToast } from "@/lib/app-toast"
import { getEffectiveAssignment } from "@/lib/schedule-builder"
import {
  deleteDepartmentRemote,
  pushAssignmentRemote,
  pushDepartments,
  pushOneDepartment,
} from "@/lib/sync-client"
import { createSyncStore } from "@/lib/sync/create-sync-store"
import { pullAll } from "@/lib/sync/sync-engine"
import { slugifyVi, teacherKey } from "@/lib/vi-text"
import type { Department } from "@/types/department"
import type { Assignment, ImportedSection } from "@/types/import"
import { sectionKey } from "@/types/import"

export type { Department }
export { getEffectiveAssignment }

const STORAGE_KEY = "timetable-departments-v2"
const META_KEY = "timetable-departments-meta-v2"

/**
 * Vân tay chỉ gồm phần "nhìn thấy được": đủ để biết snapshot server có khác
 * local không, mà không phải serialize toàn bộ sections.
 */
function fingerprintDepartments(list: Department[]): string {
  try {
    return JSON.stringify(
      list.map((d) => ({
        id: d.id,
        name: d.name,
        routeAliases: d.routeAliases,
        uploadedAt: d.uploadedAt,
        n: d.sections.length,
        a: d.assignments,
      }))
    )
  } catch {
    return String(list.length)
  }
}

/** id khoa = slug từ tên sheet Excel */
const slugify = (name: string) => slugifyVi(name, "khoa")

/**
 * Bù field cho dữ liệu cũ — đây LÀ chỗ để migration khi thêm field mới vào
 * `Department`. Chạy cho cả dữ liệu localStorage và dữ liệu từ server, nên
 * một máy nhận bản thiếu field cũng tự lành thay vì lan cái thiếu ra tiếp.
 */
function normalizeDepartments(list: Department[]): Department[] {
  return list.map((d) => ({
    ...d,
    fileName: d.fileName ?? "",
    uploadedAt: d.uploadedAt ?? 0,
    sections: d.sections ?? [],
    assignments: d.assignments ?? {},
    routeAliases: d.routeAliases ?? [],
  }))
}

const { store, useStore } = createSyncStore<Department>({
  // Giữ nguyên chuỗi "departments": đây cũng là khoá localStorage cũ được
  // đọc ngược, đổi đi là mất dữ liệu cục bộ của người đang dùng
  key: "departments",
  label: "khoa / thời khóa biểu",
  storageKey: STORAGE_KEY,
  metaKey: META_KEY,
  selectItems: (s) => s.departments,
  selectUpdatedAt: (s) => s.departmentsAt || s.updatedAt,
  push: pushDepartments,
  fingerprint: fingerprintDepartments,
  normalize: normalizeDepartments,
})

function byName(list: Department[]): Department[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "vi"))
}

export const departmentStore = {
  subscribe: store.subscribe,
  getSnapshot: store.getSnapshot,
  getServerSnapshot: store.getServerSnapshot,

  /** Thêm/ghi đè một khoa từ sheet đã chọn */
  addDepartment(
    sheetName: string,
    fileName: string,
    sections: ImportedSection[],
    opts?: { silent?: boolean }
  ) {
    const current = store.read()
    const importedId = slugify(sheetName)
    const existing = current.find(
      (d) => d.id === importedId || d.routeAliases?.includes(importedId)
    )
    const id = existing?.id ?? importedId

    // Giữ lại phân công của những nhóm vẫn còn trong file mới
    const keys = new Set(sections.map(sectionKey))
    const kept: Record<string, Assignment> = {}
    if (existing) {
      for (const [k, v] of Object.entries(existing.assignments)) {
        if (keys.has(k)) kept[k] = v
      }
    }

    const dept: Department = {
      id,
      name:
        existing &&
        (existing.id !== importedId || slugify(existing.name) !== existing.id)
          ? existing.name
          : sheetName,
      routeAliases: existing?.routeAliases ?? [],
      fileName,
      uploadedAt: Date.now(),
      sections,
      assignments: kept,
    }
    store.write(byName([...current.filter((d) => d.id !== id), dept]))

    if (!opts?.silent) {
      appToast.success(
        existing
          ? `Đã cập nhật khoa «${sheetName}»`
          : `Đã thêm khoa «${sheetName}»`,
        `${sections.length} nhóm lớp`
      )
    }
    return id
  },

  removeDepartment(id: string, opts?: { silent?: boolean }) {
    const current = store.read()
    const name = current.find((d) => d.id === id)?.name ?? id
    store.write(current.filter((d) => d.id !== id))
    void deleteDepartmentRemote(id)
    if (!opts?.silent) appToast.success(`Đã xóa khoa «${name}»`)
  },

  /** Đổi tên hiển thị của một sheet, giữ nguyên id để link hiện tại không đổi */
  renameDepartment(
    id: string,
    newName: string,
    opts?: { silent?: boolean }
  ): string | null {
    const trimmed = newName.trim()
    if (!trimmed) return null

    const current = store.read()
    const existing = current.find((d) => d.id === id)
    if (!existing) return null

    const nextId = slugify(trimmed)
    const duplicate = current.find(
      (d) =>
        d.id !== id && (d.id === nextId || d.routeAliases?.includes(nextId))
    )
    if (duplicate) {
      appToast.error(
        "URL đã được sử dụng",
        `Sheet «${duplicate.name}» đang dùng /timetable/${nextId}`
      )
      return null
    }
    if (existing.name === trimmed && existing.id === nextId) return nextId

    const updated = {
      ...existing,
      id: nextId,
      name: trimmed,
      routeAliases: [...new Set([...(existing.routeAliases ?? []), id])].filter(
        (alias) => alias !== nextId
      ),
    }
    store.write(current.map((d) => (d.id === id ? updated : d)))
    void pushOneDepartment(updated)
    if (!opts?.silent) {
      appToast.success(
        "Đã đổi tên sheet",
        `${existing.name} → ${trimmed} · /timetable/${nextId}`
      )
    }
    return nextId
  },

  /** Đổi tên môn học (theo MSMH) — cập nhật mọi nhóm lớp của mã đó */
  renameCourse(
    deptId: string,
    code: string,
    newName: string,
    opts?: { silent?: boolean }
  ) {
    const trimmed = newName.trim()
    if (!trimmed) return

    let updated: Department | undefined
    store.write(
      store.read().map((d) => {
        if (d.id !== deptId) return d
        updated = {
          ...d,
          sections: d.sections.map((s) =>
            s.code === code ? { ...s, courseName: trimmed } : s
          ),
        }
        return updated
      })
    )
    // Tên môn nằm trong sections → phải đẩy nguyên khoa
    if (updated) void pushOneDepartment(updated)
    if (!opts?.silent) {
      appToast.success("Đã đổi tên môn học", `${code} → ${trimmed}`)
    }
  },

  assign(
    deptId: string,
    key: string,
    patch: Assignment,
    opts?: { silent?: boolean }
  ) {
    store.write(
      store.read().map((d) =>
        d.id === deptId
          ? {
              ...d,
              assignments: {
                ...d.assignments,
                [key]: { ...d.assignments[key], ...patch },
              },
            }
          : d
      )
    )
    void pushAssignmentRemote(deptId, key, patch)
    if (!opts?.silent) notifyAssigned(patch)
  },

  /**
   * Đổi tên một giảng viên ở MỌI nơi phân công tham chiếu tới họ.
   *
   * Phân công trỏ vào giảng viên bằng chính tên hiển thị, nên sửa tên ở
   * trang Giảng viên mà không lan ra đây sẽ làm mọi phân công cũ mồ côi
   * trong im lặng. Vì bản ghi lại được đẩy lên Mongo, các máy khác cũng tự
   * lành qua vòng poll — không cần can thiệp localStorage từng máy.
   *
   * @returns số khoa đã bị sửa
   */
  renameTeacher(oldName: string, newName: string): number {
    const from = oldName.trim()
    const to = newName.trim()
    // So chuỗi thô để kích hoạt: sửa riêng dấu (Le → Lê) vẫn phải chạy
    if (!from || !to || from === to) return 0

    const key = teacherKey(from)
    const changed: Department[] = []

    const next = store.read().map((d) => {
      let touched = false

      const assignments: Record<string, Assignment> = {}
      for (const [k, v] of Object.entries(d.assignments)) {
        if (v?.teacher && teacherKey(v.teacher) === key) {
          assignments[k] = { ...v, teacher: to }
          touched = true
        } else {
          assignments[k] = v
        }
      }

      const sections = d.sections.map((s) => {
        if (s.teacher && teacherKey(s.teacher) === key) {
          touched = true
          return { ...s, teacher: to }
        }
        return s
      })

      if (!touched) return d
      const updated = { ...d, assignments, sections }
      changed.push(updated)
      return updated
    })

    if (changed.length === 0) return 0
    store.write(next)
    for (const d of changed) void pushOneDepartment(d)
    return changed.length
  },
}

/**
 * Phân công thường được sửa liên tiếp nhiều nhóm. Gom lại một toast tổng
 * thay vì bắn một toast cho mỗi lần click.
 */
let assignBatch = 0
let assignTimer: number | null = null
let lastAssignmentMessage = "Đã cập nhật thông tin nhóm lớp"

function notifyAssigned(patch: Assignment) {
  if (typeof window === "undefined") return
  assignBatch += 1
  if (patch.teacher !== undefined) {
    lastAssignmentMessage = patch.teacher
      ? `CB giảng dạy: ${patch.teacher}`
      : "Đã bỏ phân công CB giảng dạy"
  } else if (patch.componentType !== undefined) {
    lastAssignmentMessage = patch.componentType
      ? `Loại giảng dạy: ${patch.componentType}`
      : "Đã bỏ loại giảng dạy"
  } else if (patch.programType !== undefined) {
    lastAssignmentMessage = patch.programType
      ? `Chương trình: ${patch.programType === "graduate" ? "Sau đại học" : "Đại học"}`
      : "Đã bỏ chương trình đào tạo"
  }
  if (assignTimer != null) window.clearTimeout(assignTimer)
  assignTimer = window.setTimeout(() => {
    const count = assignBatch
    assignBatch = 0
    assignTimer = null
    if (count > 1) {
      appToast.success("Đã lưu nhóm lớp", `${count} cập nhật`)
      return
    }
    appToast.success("Đã lưu nhóm lớp", lastAssignmentMessage)
  }, 900)
}

/** Hook đọc danh sách khoa + trạng thái đồng bộ */
export function useDepartments() {
  const snapshot = useStore()
  return {
    departments: snapshot.items,
    version: snapshot.version,
    updatedAt: snapshot.updatedAt,
    remoteConfigured: snapshot.remoteConfigured,
    hydrated: snapshot.hydrated,
  }
}

/** Kéo dữ liệu mới ngay lập tức (dùng sau khi import) */
export const pullDepartmentsFromRemote = pullAll
