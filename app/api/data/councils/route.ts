import { NextRequest, NextResponse } from "next/server"

import { guardRead, guardWrite } from "@/lib/api-guard"
import {
  councilBatchToDoc,
  councilsCol,
  invalidateQueryCache,
  loadAllCouncilBatches,
  touchMeta,
} from "@/lib/mongo"
import type { CouncilBatch } from "@/types/council"

export const dynamic = "force-dynamic"

function isCouncilBatch(v: unknown): v is CouncilBatch {
  if (!v || typeof v !== "object") return false
  const b = v as CouncilBatch
  return (
    typeof b.id === "string" &&
    b.id.length > 0 &&
    typeof b.name === "string" &&
    typeof b.fileName === "string" &&
    Array.isArray(b.councils)
  )
}

/** GET — các đợt bảo vệ đã nhập */
export async function GET(request: NextRequest) {
  const denied = guardRead(request)
  if (denied) return denied
  try {
    const councils = await loadAllCouncilBatches()
    const res = NextResponse.json({ councils })
    res.headers.set(
      "Cache-Control",
      "private, max-age=10, stale-while-revalidate=60"
    )
    return res
  } catch (e) {
    console.error("[api/data/councils GET]", e)
    return NextResponse.json({ error: "mongo_error" }, { status: 502 })
  }
}

/**
 * PUT — thay toàn bộ danh sách đợt bảo vệ (cần mật khẩu quản trị).
 * Thao tác phá hủy: đợt nào không có trong body sẽ bị xóa.
 */
export async function PUT(request: NextRequest) {
  const denied = guardWrite(request)
  if (denied) return denied

  try {
    const body = (await request.json()) as { councils?: unknown }
    const list = body.councils
    if (!Array.isArray(list) || !list.every(isCouncilBatch)) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400 })
    }

    const now = Date.now()
    const col = await councilsCol()
    const ids = new Set(list.map((b) => b.id))

    if (ids.size === 0) {
      return NextResponse.json(
        { error: "empty_list_not_allowed" },
        { status: 400 }
      )
    }
    await col.deleteMany({ _id: { $nin: [...ids] } })

    if (list.length > 0) {
      await col.bulkWrite(
        list.map((b) => ({
          replaceOne: {
            filter: { _id: b.id },
            replacement: councilBatchToDoc(b, now),
            upsert: true,
          },
        }))
      )
    }

    await touchMeta({ councilsAt: now })
    invalidateQueryCache()
    return NextResponse.json({ ok: true, updatedAt: now, count: list.length })
  } catch (e) {
    console.error("[api/data/councils PUT]", e)
    return NextResponse.json({ error: "mongo_error" }, { status: 502 })
  }
}
