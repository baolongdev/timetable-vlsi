"use client"

/**
 * Danh tính presence của trình duyệt này: deviceId cố định + tên hiển thị.
 *
 * Tách khỏi component thành external store để `useSyncExternalStore` đọc
 * trực tiếp — không cần effect gọi setState lúc mount (gây cascading render)
 * mà vẫn tránh lệch hydrate giữa server và client.
 */
export const PRESENCE_PROFILE_KEY = "vlsi-presence-profile-v1"
/** ID thiết bị cố định trong trình duyệt — mỗi máy một cái */
const DEVICE_KEY = "vlsi-presence-device-v1"

export type PresenceProfile = {
  displayName: string
  anonymous: boolean
  /**
   * Người dùng đã chủ động chọn tên / ẩn danh chưa.
   * Chưa chọn KHÔNG chặn presence: mặc định vào phòng ở chế độ ẩn danh,
   * cờ này chỉ dùng để gợi ý «Đặt tên» trên giao diện.
   */
  named: boolean
}

export type PresenceIdentity = {
  profile: PresenceProfile
  deviceId: string
  /** false khi render trên server / trước lần đọc localStorage đầu tiên */
  hydrated: boolean
}

const ANONYMOUS: PresenceProfile = {
  displayName: "",
  anonymous: true,
  named: false,
}

const SERVER_SNAPSHOT: PresenceIdentity = {
  profile: ANONYMOUS,
  deviceId: "",
  hydrated: false,
}

type Store = {
  snapshot: PresenceIdentity
  listeners: Set<() => void>
}

const g = globalThis as unknown as { __vlsiPresenceIdentity?: Store }

function getStore(): Store {
  if (!g.__vlsiPresenceIdentity) {
    g.__vlsiPresenceIdentity = {
      snapshot: SERVER_SNAPSHOT,
      listeners: new Set(),
    }
  }
  return g.__vlsiPresenceIdentity
}

function readProfile(): PresenceProfile {
  try {
    const raw = localStorage.getItem(PRESENCE_PROFILE_KEY)
    if (!raw) return ANONYMOUS
    const p = JSON.parse(raw) as Partial<PresenceProfile> & { ready?: boolean }
    return {
      displayName: p.displayName ?? "",
      anonymous: p.anonymous ?? true,
      // `ready` là tên cũ của cờ này trong bản trước
      named: Boolean(p.named ?? p.ready),
    }
  } catch {
    return ANONYMOUS
  }
}

function readOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `d-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return `d-${Date.now()}`
  }
}

function ensureHydrated() {
  const store = getStore()
  if (store.snapshot.hydrated || typeof window === "undefined") return
  store.snapshot = {
    profile: readProfile(),
    deviceId: readOrCreateDeviceId(),
    hydrated: true,
  }
}

function emit() {
  for (const l of getStore().listeners) l()
}

export const presenceIdentity = {
  subscribe(listener: () => void) {
    const store = getStore()
    store.listeners.add(listener)
    return () => store.listeners.delete(listener)
  },
  getSnapshot(): PresenceIdentity {
    ensureHydrated()
    return getStore().snapshot
  },
  getServerSnapshot(): PresenceIdentity {
    return SERVER_SNAPSHOT
  },
  setProfile(profile: PresenceProfile) {
    ensureHydrated()
    const store = getStore()
    store.snapshot = { ...store.snapshot, profile }
    try {
      localStorage.setItem(PRESENCE_PROFILE_KEY, JSON.stringify(profile))
    } catch {
      // localStorage bị chặn — giữ trong phiên
    }
    emit()
  },
}

/** Tên hiển thị gửi lên server */
export function effectiveDisplayName(profile: PresenceProfile): string {
  if (profile.anonymous) return "Ẩn danh"
  return profile.displayName.trim() || "Ẩn danh"
}
