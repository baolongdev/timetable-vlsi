"use client"

import { appToast } from "@/lib/app-toast"
import { councilId } from "@/lib/parse-council-xlsx"
import { pushCouncils } from "@/lib/sync-client"
import { createSyncStore } from "@/lib/sync/create-sync-store"
import { slugifyVi } from "@/lib/vi-text"
import type { Council, CouncilBatch } from "@/types/council"

/**
 * Store các đợt bảo vệ đồ án.
 *
 * Đây là entity đồng bộ THỨ BA, và là phép thử thật cho seam của
 * `createSyncStore`: file này khai báo `key` + `label` của riêng nó, không
 * phải sửa `create-sync-store.ts` hay `app-toast.ts` một dòng nào.
 */
const STORAGE_KEY = "timetable-councils-v1"
const META_KEY = "timetable-councils-meta-v1"

/**
 * Vân tay chỉ gồm phần nhận diện được — không serialize toàn bộ đề tài
 * (một đợt có tới 442 đề tài, mỗi đề tài kèm danh sách sinh viên).
 */
function fingerprintCouncils(list: CouncilBatch[]): string {
  try {
    return JSON.stringify(
      list.map((b) => ({
        id: b.id,
        uploadedAt: b.uploadedAt,
        n: b.councils.length,
        t: b.councils.reduce((sum, c) => sum + c.topics.length, 0),
      }))
    )
  } catch {
    return String(list.length)
  }
}

/** Bù field cho dữ liệu cũ — seam migration khi thêm field vào CouncilBatch */
function normalizeCouncils(list: CouncilBatch[]): CouncilBatch[] {
  return list.map((b) => ({
    ...b,
    name: b.name ?? b.fileName ?? "",
    fileName: b.fileName ?? "",
    uploadedAt: b.uploadedAt ?? 0,
    councils: (b.councils ?? []).map((c) => ({
      ...c,
      topics: c.topics ?? [],
      major: c.major ?? "",
      campus: c.campus ?? "",
      room: c.room ?? "",
    })),
  }))
}

const { store, useStore } = createSyncStore<CouncilBatch>({
  key: "councils",
  label: "lịch hội đồng",
  storageKey: STORAGE_KEY,
  metaKey: META_KEY,
  selectItems: (s) => s.councils ?? [],
  selectUpdatedAt: (s) => s.councilsAt || s.updatedAt,
  push: pushCouncils,
  fingerprint: fingerprintCouncils,
  normalize: normalizeCouncils,
})

/** id đợt = slug từ tên file, nên nhập lại cùng file sẽ ghi đè chứ không nhân bản */
export function councilBatchId(fileName: string): string {
  return slugifyVi(fileName.replace(/\.(xlsx|xls)$/i, ""), "dot-bao-ve")
}

export const councilStore = {
  subscribe: store.subscribe,
  getSnapshot: store.getSnapshot,
  getServerSnapshot: store.getServerSnapshot,

  /** Thêm/ghi đè một đợt bảo vệ vừa nhập từ file */
  addBatch(
    fileName: string,
    councils: Council[],
    opts?: { name?: string; silent?: boolean }
  ) {
    const id = councilBatchId(fileName)
    const current = store.read()
    const existed = current.some((b) => b.id === id)

    const batch: CouncilBatch = {
      id,
      name: opts?.name?.trim() || fileName.replace(/\.(xlsx|xls)$/i, ""),
      fileName,
      uploadedAt: Date.now(),
      councils,
    }
    store.write([...current.filter((b) => b.id !== id), batch])

    if (!opts?.silent) {
      const topics = councils.reduce((n, c) => n + c.topics.length, 0)
      appToast.success(
        existed ? "Đã cập nhật đợt bảo vệ" : "Đã thêm đợt bảo vệ",
        `${councils.length} hội đồng · ${topics} đề tài`
      )
    }
    return id
  },

  removeBatch(id: string, opts?: { silent?: boolean }) {
    const current = store.read()
    const name = current.find((b) => b.id === id)?.name ?? id
    store.write(current.filter((b) => b.id !== id))
    if (!opts?.silent) appToast.success(`Đã xóa đợt bảo vệ «${name}»`)
  },

  /** Đổi nhãn hiển thị của một đợt */
  renameBatch(id: string, name: string, opts?: { silent?: boolean }) {
    const trimmed = name.trim()
    if (!trimmed) return
    store.write(
      store.read().map((b) => (b.id === id ? { ...b, name: trimmed } : b))
    )
    if (!opts?.silent) appToast.success("Đã đổi tên đợt bảo vệ", trimmed)
  },

  /** Cập nhật thông tin một hội đồng (cơ sở, phòng, ngày, giờ bắt đầu) */
  updateCouncil(
    councilId_: string,
    patch: Partial<Pick<Council, "campus" | "room" | "date" | "startTime">>,
    opts?: { silent?: boolean }
  ) {
    const batches = store.read()
    let found = false
    const next = batches.map((b) => {
      const idx = b.councils.findIndex((c) => c.id === councilId_)
      if (idx === -1) return b
      found = true
      const old = b.councils[idx]
      const updated: Council = { ...old, ...patch }
      // Regenerate ID if key fields changed
      if (
        patch.date !== undefined ||
        patch.startTime !== undefined ||
        patch.room !== undefined
      ) {
        updated.id = councilId(
          updated.name,
          updated.date,
          updated.startTime,
          updated.room
        )
      }
      const councils = [...b.councils]
      councils[idx] = updated
      return { ...b, councils }
    })
    if (!found) return
    store.write(next)
    if (!opts?.silent) appToast.success("Đã cập nhật hội đồng")
  },
}

export function useCouncilBatches() {
  const snapshot = useStore()
  return {
    batches: snapshot.items,
    version: snapshot.version,
    updatedAt: snapshot.updatedAt,
    remoteConfigured: snapshot.remoteConfigured,
    hydrated: snapshot.hydrated,
  }
}

/** Mọi hội đồng của mọi đợt, đã sắp theo ngày rồi giờ */
export function flattenCouncils(batches: CouncilBatch[]): Council[] {
  return batches
    .flatMap((b) => b.councils)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.startTime.localeCompare(b.startTime) ||
        a.name.localeCompare(b.name, "vi")
    )
}
