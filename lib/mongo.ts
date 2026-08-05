/**
 * MongoDB client — serverless-safe (cache trên globalThis).
 * Chỉ dùng phía server (Route Handlers / RSC) — `server-only` chặn build
 * nếu lỡ import từ client component.
 */
import "server-only"

import { MongoClient, type Db, type Collection } from "mongodb"
import { revalidateTag } from "next/cache"

import type { CouncilBatch } from "@/types/council"
import type { Department } from "@/types/department"
import type { Lecturer } from "@/types/lecturer"

/**
 * Kiểu document + hàm ánh xạ nằm ở `lib/mongo-mappers.ts` (hàm thuần, test
 * được). Re-export ở đây để mọi nơi vẫn `import { ... } from "@/lib/mongo"`
 * như cũ.
 */
export type {
  CouncilBatchDoc,
  DepartmentDoc,
  LecturerDoc,
  PresenceDoc,
  StoredLecturerDoc,
  SyncMetaDoc,
} from "@/lib/mongo-mappers"
export {
  councilBatchToDoc,
  departmentToDoc,
  docToCouncilBatch,
  docToDepartment,
  docToLecturer,
  lecturerToDoc,
} from "@/lib/mongo-mappers"

import {
  docToCouncilBatch,
  docToDepartment,
  docToLecturer,
  type CouncilBatchDoc,
  type DepartmentDoc,
  type LecturerDoc,
  type PresenceDoc,
  type SyncMetaDoc,
} from "@/lib/mongo-mappers"

const DEFAULT_DB = "timetable-vlsi"

type MongoGlobal = {
  __vlsiMongoClient?: MongoClient
  __vlsiMongoPromise?: Promise<MongoClient>
}

function getMongoGlobal(): MongoGlobal {
  return globalThis as unknown as MongoGlobal
}

export function hasMongo(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim())
}

const CONNECT_MAX_RETRIES = 3
const CONNECT_RETRY_DELAY_MS = 500

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) throw new Error("MONGODB_URI is not set")

  const g = getMongoGlobal()
  if (g.__vlsiMongoClient) return g.__vlsiMongoClient

  if (!g.__vlsiMongoPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8_000,
    })
    g.__vlsiMongoPromise = (async () => {
      let lastErr: unknown
      for (let attempt = 1; attempt <= CONNECT_MAX_RETRIES; attempt++) {
        try {
          const connected = await client.connect()
          g.__vlsiMongoClient = connected
          return connected
        } catch (err) {
          lastErr = err
          if (attempt < CONNECT_MAX_RETRIES) {
            await new Promise((r) =>
              setTimeout(r, CONNECT_RETRY_DELAY_MS * attempt)
            )
          }
        }
      }
      // All retries failed — clear promise so next call retries again
      g.__vlsiMongoPromise = undefined
      throw lastErr
    })()
  }
  return g.__vlsiMongoPromise
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient()
  const name = process.env.MONGODB_DB?.trim() || DEFAULT_DB
  return client.db(name)
}

export async function departmentsCol(): Promise<Collection<DepartmentDoc>> {
  const db = await getMongoDb()
  const col = db.collection<DepartmentDoc>("departments")
  await ensureCoreIndexes(col, "departments", [
    { key: { name: 1 }, options: { name: "dept_name_1" } },
    { key: { updatedAt: -1 }, options: { name: "dept_updatedAt_-1" } },
  ])
  return col
}

export async function lecturersCol(): Promise<Collection<LecturerDoc>> {
  const db = await getMongoDb()
  const col = db.collection<LecturerDoc>("lecturers")
  await ensureCoreIndexes(col, "lecturers", [
    { key: { staffId: 1 }, options: { name: "lecturer_staffId_1", sparse: true } },
    { key: { name: 1 }, options: { name: "lecturer_name_1" } },
    { key: { updatedAt: -1 }, options: { name: "lecturer_updatedAt_-1" } },
  ])
  return col
}

export async function syncMetaCol(): Promise<Collection<SyncMetaDoc>> {
  const db = await getMongoDb()
  return db.collection<SyncMetaDoc>("sync_meta")
}

/**
 * Core collection indexes — chạy 1 lần per process, fail silently.
 * Dùng `createIndex` thay vì `createIndexes` để idempotent.
 */
type IndexSpec = {
  key: Record<string, 1 | -1>
  options?: { name?: string; sparse?: boolean; unique?: boolean }
}

const coreIndexPromises = new Map<string, Promise<void>>()

type CoreCollection = {
  createIndex(
    indexSpec: Record<string, 1 | -1>,
    options?: Record<string, unknown>
  ): Promise<string>
}

async function ensureCoreIndexes(
  col: CoreCollection,
  collectionName: string,
  indexes: IndexSpec[]
): Promise<void> {
  const key = `core-indexes-${collectionName}`
  if (coreIndexPromises.has(key)) return coreIndexPromises.get(key)!

  const p = (async () => {
    try {
      for (const idx of indexes) {
        await col.createIndex(idx.key, {
          ...idx.options,
          background: true,
        })
      }
    } catch (e) {
      console.error(`[mongo] ensureCoreIndexes(${collectionName})`, e)
    }
  })()

  coreIndexPromises.set(key, p)
  return p
}

/**
 * Presence dùng TTL index để Mongo TỰ xóa doc quá hạn — không cần
 * `deleteMany` thủ công ở mỗi request nữa.
 *
 * TTL của Mongo chạy trên field kiểu Date, trong khi `lastSeen` là số ms
 * (client so sánh số cho tiện). Vì vậy doc mang thêm `expiresAt: Date`
 * chỉ để phục vụ index này.
 */
let presenceIndexReady: Promise<void> | null = null

async function ensurePresenceIndexes(col: Collection<PresenceDoc>) {
  if (!presenceIndexReady) {
    presenceIndexReady = (async () => {
      await col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
      await col.createIndex({ lastSeen: -1 })
    })().catch((e) => {
      // Index lỗi (quyền hạn / đang tạo) không được làm chết request
      console.error("[mongo] ensurePresenceIndexes", e)
      presenceIndexReady = null
    })
  }
  return presenceIndexReady
}

export async function presenceCol(): Promise<Collection<PresenceDoc>> {
  const db = await getMongoDb()
  const col = db.collection<PresenceDoc>("presence")
  await ensurePresenceIndexes(col)
  return col
}

export async function touchMeta(
  patch: Partial<
    Pick<SyncMetaDoc, "departmentsAt" | "lecturersAt" | "councilsAt">
  >
): Promise<void> {
  const col = await syncMetaCol()
  const now = Date.now()
  const existing = await col.findOne({ _id: "global" })
  const doc: SyncMetaDoc = {
    _id: "global",
    departmentsAt: patch.departmentsAt ?? existing?.departmentsAt ?? now,
    lecturersAt: patch.lecturersAt ?? existing?.lecturersAt ?? now,
    councilsAt: patch.councilsAt ?? existing?.councilsAt ?? now,
  }
  // Cast: driver WithoutId<> conflict with custom string _id
  await col.replaceOne({ _id: "global" }, doc as never, { upsert: true })
}

export async function getMeta(): Promise<SyncMetaDoc | null> {
  const col = await syncMetaCol()
  return col.findOne({ _id: "global" })
}

export async function councilsCol(): Promise<Collection<CouncilBatchDoc>> {
  const db = await getMongoDb()
  const col = db.collection<CouncilBatchDoc>("councils")
  await ensureCoreIndexes(col, "councils", [
    { key: { uploadedAt: -1 }, options: { name: "council_uploadedAt_-1" } },
  ])
  return col
}

export async function loadAllCouncilBatches(): Promise<CouncilBatch[]> {
  return getCached("councils-all", 8_000, async () => {
    const col = await councilsCol()
    const docs = await col.find({}).sort({ uploadedAt: -1 }).toArray()
    return docs.map(docToCouncilBatch)
  })
}

export async function loadAllDepartments(): Promise<Department[]> {
  return getCached("departments-all", 8_000, async () => {
    const col = await departmentsCol()
    const docs = await col.find({}).sort({ name: 1 }).toArray()
    return docs.map(docToDepartment)
  })
}

export async function loadAllLecturers(): Promise<Lecturer[]> {
  return getCached("lecturers-all", 8_000, async () => {
    const col = await lecturersCol()
    const docs = await col.find({}).toArray()
    return docs.map(docToLecturer).sort((a, b) => {
      const na = Number(a.id)
      const nb = Number(b.id)
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb
      return a.name.localeCompare(b.name, "vi")
    })
  })
}

export type ServerMeta = {
  departmentsAt: number
  lecturersAt: number
  councilsAt: number
  /** max của các mốc trên */
  updatedAt: number
}

/**
 * Mốc thay đổi của TỪNG loại dữ liệu.
 *
 * Tách riêng từng mốc là quan trọng: mỗi store phía client đồng bộ độc lập,
 * nếu dùng chung một `updatedAt` thì sửa giảng viên sẽ làm store khoa tưởng
 * mình cũ và ngược lại.
 */
export async function getServerMeta(): Promise<ServerMeta> {
  return getCached("server-meta", 3_000, async () => {
    const meta = await getMeta()
    if (meta) {
      const departmentsAt = meta.departmentsAt || 0
      const lecturersAt = meta.lecturersAt || 0
      const councilsAt = meta.councilsAt || 0
      return {
        departmentsAt,
        lecturersAt,
        councilsAt,
        updatedAt: Math.max(departmentsAt, lecturersAt, councilsAt),
      }
    }
    // Chưa có doc meta (DB cũ) → suy ra từ updatedAt lớn nhất mỗi collection
    const latest = async (col: Collection<{ updatedAt: number }>) => {
      const [doc] = await col
        .find({}, { projection: { updatedAt: 1 } })
        .sort({ updatedAt: -1 })
        .limit(1)
        .toArray()
      return doc?.updatedAt ?? 0
    }
    const [departmentsAt, lecturersAt, councilsAt] = await Promise.all([
      departmentsCol().then((c) =>
        latest(c as unknown as Collection<{ updatedAt: number }>)
      ),
      lecturersCol().then((c) =>
        latest(c as unknown as Collection<{ updatedAt: number }>)
      ),
      councilsCol().then((c) =>
        latest(c as unknown as Collection<{ updatedAt: number }>)
      ),
    ])
    return {
      departmentsAt,
      lecturersAt,
      councilsAt,
      updatedAt: Math.max(departmentsAt, lecturersAt, councilsAt),
    }
  })
}

export async function getServerUpdatedAt(): Promise<number> {
  return (await getServerMeta()).updatedAt
}

// ── In-memory cache (globalThis singleton) ──────────────────────────

type CacheEntry<T> = { data: T; expiresAt: number }

type CacheGlobal = {
  __vlsiQueryCache?: Map<string, CacheEntry<unknown>>
}

function getCacheMap(): Map<string, CacheEntry<unknown>> {
  const g = globalThis as unknown as CacheGlobal
  if (!g.__vlsiQueryCache) g.__vlsiQueryCache = new Map()
  return g.__vlsiQueryCache
}

async function getCached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const map = getCacheMap()
  const now = Date.now()
  const hit = map.get(key)
  if (hit && hit.expiresAt > now) return hit.data as T
  const data = await fetcher()
  map.set(key, { data, expiresAt: now + ttlMs })
  return data
}

/**
 * Xoá cache sau khi mutate — gọi từ route handler.
 * Tự invalidate in-memory cache + revalidateTag Next.js.
 */
export function invalidateQueryCache() {
  getCacheMap().clear()
  try {
    revalidateTag("departments", "seconds")
    revalidateTag("lecturers", "seconds")
    revalidateTag("councils", "seconds")
  } catch {
    // revalidateTag chỉ chạy được trong Server Action / Route Handler
  }
}
