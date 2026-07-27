"use client"

import { fetchSyncSnapshot, type SyncSnapshot } from "@/lib/sync-client"

/**
 * Một vòng đồng bộ DUY NHẤT cho cả app.
 *
 * `/api/data` trả về snapshot đầy đủ (departments + lecturers). Trước đây
 * mỗi store tự chạy vòng poll riêng, nên một trang dùng cả hai store sẽ tải
 * nguyên snapshot hai lần mỗi 30 giây rồi mỗi bên vứt đi một nửa. Nay engine
 * gọi một lần và phân phối cho các consumer đã đăng ký.
 */
export type SyncConsumer = {
  key: string
  /** Mốc cập nhật local của riêng consumer (0 = chưa từng đồng bộ) */
  localUpdatedAt: () => number
  /** Áp snapshot server — consumer tự quyết last-write-wins */
  apply: (snapshot: SyncSnapshot) => void | Promise<void>
  /** Server báo chưa cấu hình Mongo */
  onNotConfigured: () => void
}

const POLL_BASE = 30_000
const POLL_MAX = 120_000
const POLL_BACKOFF_FACTOR = 1.5

type EngineState = {
  consumers: Map<string, SyncConsumer>
  inFlight: Promise<boolean> | null
  timer: number | null
  interval: number
  /** Số hook đang cần vòng poll — về 0 thì dừng hẳn */
  subscribers: number
  listenersBound: boolean
  remoteConfigured: boolean | null
}

const g = globalThis as unknown as { __vlsiSyncEngine?: EngineState }

function engine(): EngineState {
  if (!g.__vlsiSyncEngine) {
    g.__vlsiSyncEngine = {
      consumers: new Map(),
      inFlight: null,
      timer: null,
      interval: POLL_BASE,
      subscribers: 0,
      listenersBound: false,
      remoteConfigured: null,
    }
  }
  return g.__vlsiSyncEngine
}

export function registerSyncConsumer(consumer: SyncConsumer) {
  engine().consumers.set(consumer.key, consumer)
}

/**
 * `since` gửi lên là mốc NHỎ NHẤT trong các consumer: server so với
 * max(departmentsAt, lecturersAt), nên lấy min đảm bảo không bỏ sót thay
 * đổi của consumer đang tụt lại phía sau.
 *
 * Consumer chưa từng đồng bộ (mốc 0) bị BỎ QUA chứ không phủ quyết cả app:
 * trước đây chỉ cần một store còn trống là `since` thành undefined vĩnh
 * viễn, và toàn bộ đường 304 không bao giờ được dùng.
 */
function computeSince(state: EngineState): number | undefined {
  let min = Number.POSITIVE_INFINITY
  for (const c of state.consumers.values()) {
    const at = c.localUpdatedAt()
    if (at <= 0) continue
    if (at < min) min = at
  }
  return Number.isFinite(min) ? min : undefined
}

/**
 * Kéo snapshot và phân phối.
 *
 * Deduplication: Nếu đã có một request đang bay (`state.inFlight`), các
 * lời gọi tiếp theo trả về cùng một Promise thay vì tạo request mới.
 * Vì `state.inFlight` được gán trong cùng một microtask, hai `pullAll()`
 * gọi liên tiếp trong cùng một event loop tick sẽ share cùng một fetch.
 */
export function pullAll(): Promise<boolean> {
  const state = engine()
  if (state.inFlight) return state.inFlight

  state.inFlight = (async () => {
    try {
      const result = await fetchSyncSnapshot(computeSince(state))

      if (!result.ok) {
        if (result.reason === "mongo_not_configured") {
          state.remoteConfigured = false
          for (const c of state.consumers.values()) c.onNotConfigured()
        }
        return false
      }

      state.remoteConfigured = true
      if ("notModified" in result) return true
      if (!("data" in result)) return false

      /*
       * Cách ly consumer: một store lỗi không được làm chết vòng đồng bộ của
       * store còn lại. Trước đây `await c.apply()` chạy tuần tự và không bọc
       * try — một exception làm `pullAll()` reject, `schedule()` không bao
       * giờ hẹn lại, và toàn app ngừng đồng bộ tới khi người dùng focus lại
       * tab.
       */
      await Promise.allSettled(
        [...state.consumers.values()].map(async (c) => {
          try {
            await c.apply(result.data)
          } catch (e) {
            console.error("[sync] apply", c.key, e)
          }
        })
      )
      return true
    } catch (e) {
      console.error("[sync] pullAll", e)
      return false
    } finally {
      state.inFlight = null
    }
  })()

  return state.inFlight
}

export function isRemoteConfigured(): boolean | null {
  return engine().remoteConfigured
}

function schedule(state: EngineState) {
  if (state.timer != null) window.clearTimeout(state.timer)
  state.timer = window.setTimeout(async () => {
    state.timer = null
    try {
      const before = snapshotOfMarks(state)
      const ok = await pullAll()
      if (ok) {
        const after = snapshotOfMarks(state)
        if (after === before) {
          // Không có gì đổi → giãn dần nhịp hỏi để đỡ tốn request
          state.interval = Math.min(
            state.interval * POLL_BACKOFF_FACTOR,
            POLL_MAX
          )
        } else {
          state.interval = POLL_BASE
        }
      }
    } finally {
      // Hẹn lại trong `finally`: bất kể lượt vừa rồi lỗi thế nào, vòng poll
      // vẫn phải sống. Đây là chốt cuối cùng chống tình trạng app im lặng
      // ngừng đồng bộ.
      if (state.subscribers > 0) schedule(state)
    }
  }, state.interval)
}

/** Chuỗi mốc của mọi consumer — dùng để biết vòng poll vừa rồi có đổi gì không */
function snapshotOfMarks(state: EngineState): string {
  const parts: string[] = []
  for (const c of state.consumers.values())
    parts.push(`${c.key}:${c.localUpdatedAt()}`)
  return parts.join("|")
}

function resetInterval(state: EngineState) {
  state.interval = POLL_BASE
  if (state.subscribers > 0) schedule(state)
}

const onFocus = () => {
  const state = engine()
  resetInterval(state)
  void pullAll()
}

const onVisibility = () => {
  const state = engine()
  if (document.visibilityState === "visible") {
    resetInterval(state)
    void pullAll()
  } else if (state.timer != null) {
    // Tab ẩn → ngừng hỏi, sẽ pull lại ngay khi quay lại
    window.clearTimeout(state.timer)
    state.timer = null
  }
}

/**
 * Bật vòng poll. Đếm tham chiếu: nhiều hook cùng gọi vẫn chỉ một timer.
 * @returns hàm dừng
 */
export function startSyncLoop(): () => void {
  if (typeof window === "undefined") return () => {}
  const state = engine()
  state.subscribers += 1

  if (!state.listenersBound) {
    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibility)
    state.listenersBound = true
  }
  if (state.timer == null) {
    state.interval = POLL_BASE
    schedule(state)
  }
  void pullAll()

  return () => {
    state.subscribers -= 1
    if (state.subscribers > 0) return
    if (state.timer != null) {
      window.clearTimeout(state.timer)
      state.timer = null
    }
    if (state.listenersBound) {
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibility)
      state.listenersBound = false
    }
  }
}
