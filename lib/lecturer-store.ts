"use client"

import { initialLecturers } from "@/data/lecturers"
import { appToast } from "@/lib/app-toast"
// Chiều import: lecturer-store → department-store (không được ngược lại)
import { departmentStore } from "@/lib/department-store"
import { pushLecturers } from "@/lib/sync-client"
import { createSyncStore } from "@/lib/sync/create-sync-store"
import type { Lecturer } from "@/types/lecturer"

const STORAGE_KEY = "timetable-lecturers-v1"
const META_KEY = "timetable-lecturers-meta-v1"

function fingerprintLecturers(list: Lecturer[]): string {
  try {
    return JSON.stringify(
      list.map((l) => ({
        id: l.id,
        name: l.name,
        role: l.role,
        staffId: l.staffId,
        departmentId: l.departmentId,
        guestDepartmentIds: l.guestDepartmentIds,
        email: l.email,
        phone: l.phone,
      }))
    )
  } catch {
    return String(list.length)
  }
}

/** Bù các field được thêm sau này cho dữ liệu lưu từ bản cũ */
function normalizeLecturers(list: Lecturer[]): Lecturer[] {
  return list.map((l) => ({
    ...l,
    staffId: l.staffId ?? "",
    departmentId: l.departmentId ?? "",
    guestDepartmentIds: l.guestDepartmentIds ?? [],
  }))
}

const { store, useStore } = createSyncStore<Lecturer>({
  key: "lecturers",
  label: "giảng viên",
  storageKey: STORAGE_KEY,
  metaKey: META_KEY,
  selectItems: (s) => s.lecturers,
  selectUpdatedAt: (s) => s.lecturersAt || s.updatedAt,
  push: pushLecturers,
  fingerprint: fingerprintLecturers,
  normalize: normalizeLecturers,
  seed: () => initialLecturers,
})

/** id kế tiếp: max số hiện có + 1 */
function nextId(list: Lecturer[]): string {
  return String(Math.max(0, ...list.map((l) => Number(l.id) || 0)) + 1)
}

export const lecturerStore = {
  subscribe: store.subscribe,
  getSnapshot: store.getSnapshot,
  getServerSnapshot: store.getServerSnapshot,

  setAll(lecturers: Lecturer[]) {
    store.write(lecturers)
  },

  /** Giữ liên kết giảng viên khi slug của khoa đổi theo tên sheet */
  renameDepartmentId(oldId: string, newId: string) {
    if (!oldId || !newId || oldId === newId) return 0
    const current = store.read()
    let changed = 0
    const next = current.map((lecturer) => {
      const departmentId =
        lecturer.departmentId === oldId ? newId : lecturer.departmentId
      const guestDepartmentIds = [
        ...new Set(
          (lecturer.guestDepartmentIds ?? []).map((id) =>
            id === oldId ? newId : id
          )
        ),
      ]
      if (
        departmentId === lecturer.departmentId &&
        guestDepartmentIds.every(
          (id, index) => id === lecturer.guestDepartmentIds[index]
        ) &&
        guestDepartmentIds.length === lecturer.guestDepartmentIds.length
      ) {
        return lecturer
      }
      changed += 1
      return { ...lecturer, departmentId, guestDepartmentIds }
    })
    if (changed > 0) store.write(next)
    return changed
  },

  upsert(data: Omit<Lecturer, "id"> & { id?: string }) {
    const current = store.read()
    const fields = {
      name: data.name,
      role: data.role,
      departmentId: data.departmentId,
      guestDepartmentIds: data.guestDepartmentIds ?? [],
      email: data.email,
      phone: data.phone,
      note: data.note,
      staffId: data.staffId,
    }

    // Validate staffId uniqueness (MSCB)
    const trimmedStaffId = data.staffId?.trim()
    if (trimmedStaffId) {
      const duplicate = current.find(
        (l) =>
          l.staffId?.trim() === trimmedStaffId && l.id !== data.id
      )
      if (duplicate) {
        appToast.error(
          "MSCB đã tồn tại",
          `MSCB «${trimmedStaffId}» đã thuộc về «${duplicate.name}»`
        )
        return null
      }
    }

    if (data.id) {
      const prev = current.find((l) => l.id === data.id)
      store.write(
        current.map((l) => (l.id === data.id ? { ...l, ...fields } : l))
      )

      /*
       * Đổi tên phải lan tới mọi phân công đang trỏ vào tên cũ. Không có
       * bước này, sửa một lỗi chính tả ở đây sẽ làm toàn bộ phân công của
       * người đó mồ côi mà không báo gì.
       */
      if (prev && prev.name.trim() !== data.name.trim()) {
        const affected = departmentStore.renameTeacher(prev.name, data.name)
        if (affected > 0) {
          appToast.success(
            "Đã cập nhật giảng viên",
            `${data.name} · cập nhật phân công ở ${affected} khoa`
          )
          return data.id
        }
      }

      appToast.success("Đã cập nhật giảng viên", data.name)
      return data.id
    }

    const id = nextId(current)
    store.write([...current, { id, ...fields }])
    appToast.success("Đã thêm giảng viên", data.name)
    return id
  },

  remove(id: string) {
    const current = store.read()
    const name = current.find((l) => l.id === id)?.name ?? id
    store.write(current.filter((l) => l.id !== id))
    appToast.success("Đã xóa giảng viên", name)
  },
}

export function useLecturers() {
  const snapshot = useStore()
  return {
    lecturers: snapshot.items,
    version: snapshot.version,
    updatedAt: snapshot.updatedAt,
    remoteConfigured: snapshot.remoteConfigured,
    hydrated: snapshot.hydrated,
  }
}
