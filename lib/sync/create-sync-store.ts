"use client"

import * as React from "react"

import { appToast } from "@/lib/app-toast"
import type { SyncSnapshot } from "@/lib/sync-client"
import {
  isRemoteConfigured,
  pullAll,
  registerSyncConsumer,
  startSyncLoop,
} from "@/lib/sync/sync-engine"

/**
 * Factory dựng một store đồng bộ: localStorage + đẩy/kéo server theo
 * last-write-wins.
 *
 * `department-store` và `lecturer-store` trước đây là hai bản sao gần như
 * từng dòng của cùng một cơ chế (~500 dòng mỗi file): hydrate, ghi
 * localStorage, debounce push, backoff poll, so vân tay để quyết định có
 * toast hay không. Toàn bộ phần đó nằm ở đây; mỗi store chỉ còn khai báo
 * cấu hình và các thao tác nghiệp vụ của riêng nó.
 */
export type SyncStoreSnapshot<T> = {
  items: T[]
  version: number
  updatedAt: number
  remoteConfigured: boolean | null
}

export type SyncStoreConfig<T> = {
  /**
   * Định danh store: khoá singleton trên `globalThis`, khoá consumer của sync
   * engine, và khoá localStorage cũ để đọc ngược.
   *
   * Là `string` chứ không phải union đóng: thêm một entity đồng bộ thứ ba
   * trước đây phải sửa cả file này và `lib/app-toast.ts` — hai file dùng chung
   * mà chẳng liên quan gì tới entity mới. Nay chỉ cần thêm một file store.
   */
  key: string
  /** Nhãn tiếng Việt cho toast, vd. "khoa / thời khóa biểu" */
  label: string
  storageKey: string
  metaKey: string
  /** Lấy phần dữ liệu của store này ra khỏi snapshot chung */
  selectItems: (snapshot: SyncSnapshot) => T[]
  /** Mốc server của riêng loại dữ liệu này */
  selectUpdatedAt: (snapshot: SyncSnapshot) => number
  push: (items: T[]) => Promise<boolean>
  /**
   * Chuỗi đại diện nội dung — chỉ báo "có cập nhật mới" khi vân tay đổi,
   * tránh toast mỗi vòng poll.
   */
  fingerprint: (items: T[]) => string
  /**
   * Bù field cho dữ liệu cũ. Chạy cho dữ liệu đọc từ localStorage **và** dữ
   * liệu nhận từ server — đây là seam migration khi thêm field mới vào entity.
   */
  normalize?: (items: T[]) => T[]
  /** Dữ liệu mồi khi cả local lẫn server đều trống */
  seed?: () => T[]
}

type InternalState<T> = {
  items: T[]
  updatedAt: number
}

type StoreGlobal<T> = {
  state: InternalState<T>
  hydrated: boolean
  syncing: boolean
  version: number
  listeners: Set<() => void>
  snapshot: SyncStoreSnapshot<T>
  pushTimer: number | null
  seeded: boolean
  hasRemoteApplied: boolean
}

export type SyncStore<T> = {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => SyncStoreSnapshot<T>
  getServerSnapshot: () => SyncStoreSnapshot<T>
  /** Đọc mảng hiện tại (đảm bảo đã hydrate) */
  read: () => T[]
  /** Ghi mảng mới: lưu local, phát tín hiệu, hẹn đẩy lên server */
  write: (items: T[]) => void
  /** Ghi local nhưng KHÔNG đẩy lên server (dùng khi vừa nhận từ server) */
  writeLocalOnly: (items: T[], updatedAt: number) => void
  ensureHydrated: () => void
}

/** Chờ gộp nhiều mutate liên tiếp rồi mới ghi localStorage / gọi API */
const PUSH_DEBOUNCE_MS = 400
const STORAGE_DEBOUNCE_MS = 200

export function createSyncStore<T>(config: SyncStoreConfig<T>): {
  store: SyncStore<T>
  useStore: () => SyncStoreSnapshot<T> & { hydrated: boolean }
} {
  const globalKey = `__vlsiSyncStore_${config.key}`

  const emptySnapshot: SyncStoreSnapshot<T> = {
    items: [],
    version: 0,
    updatedAt: 0,
    remoteConfigured: null,
  }

  function getG(): StoreGlobal<T> {
    const g = globalThis as unknown as Record<
      string,
      StoreGlobal<T> | undefined
    >
    let store = g[globalKey]
    if (!store) {
      store = {
        state: { items: [], updatedAt: 0 },
        hydrated: false,
        syncing: false,
        version: 0,
        listeners: new Set(),
        snapshot: emptySnapshot,
        pushTimer: null,
        seeded: false,
        hasRemoteApplied: false,
      }
      g[globalKey] = store
    }
    return store
  }

  function emit() {
    for (const l of getG().listeners) l()
  }

  /**
   * Chuẩn hoá — áp cho CẢ dữ liệu localStorage LẪN dữ liệu từ server.
   *
   * Trước đây chỉ đường localStorage gọi `normalize`, còn `apply()` ghi
   * thẳng mảng từ server vào state rồi persist lại. Hệ quả: field mới thêm
   * chỉ được bù trên máy của người vừa sửa; máy khác nhận bản chưa bù, và
   * chính bản chưa bù đó bị ghi xuống localStorage. Đây đúng là kiểu lỗi đã
   * xảy ra một lần với `Lecturer.departmentId` (commit 2e7a6ac).
   */
  function norm(items: T[]): T[] {
    return config.normalize ? config.normalize(items) : items
  }

  // ── localStorage (ghi có debounce) ────────────────────────────────
  let storageTimer: number | null = null

  function flushStorage() {
    const store = getG()
    try {
      window.localStorage.setItem(
        config.storageKey,
        JSON.stringify({ items: store.state.items })
      )
      window.localStorage.setItem(
        config.metaKey,
        JSON.stringify({ updatedAt: store.state.updatedAt })
      )
    } catch {
      // localStorage đầy / bị chặn — giữ state trong phiên
    }
  }

  /**
   * Serialize cả danh sách là việc nặng (mỗi khoa mang theo toàn bộ
   * sections), nên gom lại thay vì chạy đồng bộ trên từng lần click.
   */
  function scheduleStorage() {
    if (typeof window === "undefined") return
    if (storageTimer != null) window.clearTimeout(storageTimer)
    storageTimer = window.setTimeout(() => {
      storageTimer = null
      flushStorage()
    }, STORAGE_DEBOUNCE_MS)
  }

  function loadFromStorage(): InternalState<T> {
    if (typeof window === "undefined") return { items: [], updatedAt: 0 }
    try {
      const raw = window.localStorage.getItem(config.storageKey)
      const metaRaw = window.localStorage.getItem(config.metaKey)
      const meta = metaRaw
        ? (JSON.parse(metaRaw) as { updatedAt?: number })
        : {}
      if (!raw) return { items: [], updatedAt: meta.updatedAt ?? 0 }
      const parsed = JSON.parse(raw) as { items?: T[] } & Record<
        string,
        unknown
      >
      // Khóa cũ dùng tên riêng ("departments" / "lecturers")
      const legacy = (parsed[config.key] as T[] | undefined) ?? undefined
      const items = parsed.items ?? legacy ?? []
      return { items: norm(items), updatedAt: meta.updatedAt ?? 0 }
    } catch {
      return { items: [], updatedAt: 0 }
    }
  }

  function setSnapshot(remoteConfigured: boolean | null) {
    const store = getG()
    store.version += 1
    store.snapshot = {
      items: store.state.items,
      version: store.version,
      updatedAt: store.state.updatedAt,
      remoteConfigured,
    }
  }

  function ensureHydrated() {
    const store = getG()
    if (store.hydrated || typeof window === "undefined") return
    let loaded = loadFromStorage()
    if (loaded.items.length === 0 && config.seed) {
      loaded = { items: config.seed(), updatedAt: 0 }
      store.seeded = true
    }
    store.state = loaded
    store.hydrated = true
    setSnapshot(isRemoteConfigured())
  }

  // ── Đẩy lên server (debounce) ─────────────────────────────────────
  async function flushToRemote() {
    const store = getG()
    if (store.syncing) return
    store.syncing = true
    try {
      const ok = await config.push(store.state.items)
      if (ok && isRemoteConfigured() !== true) {
        setSnapshot(true)
        emit()
      }
    } finally {
      store.syncing = false
    }
  }

  function schedulePush() {
    if (typeof window === "undefined") return
    if (isRemoteConfigured() === false) return
    const store = getG()
    if (store.pushTimer != null) window.clearTimeout(store.pushTimer)
    store.pushTimer = window.setTimeout(() => {
      store.pushTimer = null
      void flushToRemote()
    }, PUSH_DEBOUNCE_MS)
  }

  const store: SyncStore<T> = {
    subscribe(listener) {
      const s = getG()
      s.listeners.add(listener)
      return () => s.listeners.delete(listener)
    },
    getSnapshot() {
      ensureHydrated()
      return getG().snapshot
    },
    getServerSnapshot() {
      return emptySnapshot
    },
    read() {
      ensureHydrated()
      return getG().state.items
    },
    write(items) {
      ensureHydrated()
      const s = getG()
      s.state = { items, updatedAt: Date.now() }
      setSnapshot(isRemoteConfigured())
      scheduleStorage()
      emit()
      schedulePush()
    },
    writeLocalOnly(items, updatedAt) {
      ensureHydrated()
      const s = getG()
      s.state = { items, updatedAt }
      setSnapshot(isRemoteConfigured())
      scheduleStorage()
      emit()
    },
    ensureHydrated,
  }

  // ── Đăng ký với engine đồng bộ ────────────────────────────────────
  registerSyncConsumer({
    key: config.key,
    localUpdatedAt: () => getG().state.updatedAt,
    onNotConfigured() {
      setSnapshot(false)
      emit()
    },
    async apply(snapshot) {
      ensureHydrated()
      const s = getG()
      // Chuẩn hoá TRƯỚC khi so vân tay và trước khi ghi xuống localStorage
      const remoteItems = norm(config.selectItems(snapshot))
      const remoteAt = config.selectUpdatedAt(snapshot)

      // Server trống
      if (remoteItems.length === 0) {
        if (s.state.items.length > 0) {
          // Local có dữ liệu → đẩy lên thay vì bị xóa trắng
          await config.push(s.state.items)
        } else if (config.seed && !s.seeded) {
          s.seeded = true
          const seeded = config.seed()
          store.write(seeded)
        } else if (s.state.updatedAt <= 0) {
          /*
           * Cả hai bên đều trống: vẫn phải ghi nhận mốc, nếu không
           * `state.updatedAt` mãi bằng 0 → `computeSince()` không gửi được
           * `?since=` → server không bao giờ trả 304. Trên máy mới cài
           * (chưa import khoa nào) đường 304 trước đây chết hoàn toàn.
           */
          store.writeLocalOnly(s.state.items, remoteAt || Date.now())
        }
        return
      }

      // Local mới hơn server (sửa lúc offline) → đẩy lên
      if (
        s.state.updatedAt > 0 &&
        remoteAt > 0 &&
        s.state.updatedAt > remoteAt &&
        s.state.items.length > 0
      ) {
        await config.push(s.state.items)
        return
      }

      const changed =
        config.fingerprint(s.state.items) !== config.fingerprint(remoteItems)
      const firstApply = !s.hasRemoteApplied

      store.writeLocalOnly(remoteItems, remoteAt || Date.now())
      s.hasRemoteApplied = true

      if (changed) {
        if (firstApply) appToast.remoteLoaded(config.label)
        else appToast.remoteUpdate(config.label)
      }
    },
  })

  /** Hook đọc store + tự bật vòng đồng bộ khi có component đang dùng */
  function useStore() {
    const snapshot = React.useSyncExternalStore(
      store.subscribe,
      store.getSnapshot,
      store.getServerSnapshot
    )

    React.useEffect(() => startSyncLoop(), [])

    return {
      ...snapshot,
      /**
       * Suy ra từ chính snapshot: `getServerSnapshot` luôn có version 0, còn
       * `ensureHydrated` phía client tăng version lên ≥ 1. Nhờ vậy không cần
       * `useState` + `setState` trong effect chỉ để biết đã hydrate hay chưa.
       */
      hydrated: snapshot.version > 0,
    }
  }

  return { store, useStore }
}

export { pullAll }
