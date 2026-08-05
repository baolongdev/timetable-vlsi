import { NextRequest, NextResponse } from "next/server"

import { guardRead } from "@/lib/api-guard"
import {
  getServerMeta,
  loadAllCouncilBatches,
  loadAllDepartments,
  loadAllLecturers,
} from "@/lib/mongo"

export const dynamic = "force-dynamic"

/**
 * GET /api/data — full snapshot dùng chung cho cả departments và lecturers.
 * `?since=ms` → 304 nếu không có gì đổi kể từ mốc đó.
 */
export async function GET(request: NextRequest) {
  const denied = guardRead(request)
  if (denied) return denied

  try {
    const sinceRaw = request.nextUrl.searchParams.get("since")
    const since = sinceRaw ? Number(sinceRaw) : 0
    const meta = await getServerMeta()
    const { updatedAt } = meta

    if (since > 0 && updatedAt > 0 && updatedAt <= since) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          "Cache-Control": "private, max-age=0, must-revalidate",
          ETag: `"${updatedAt}"`,
        },
      })
    }

    const [departments, lecturers, councils] = await Promise.all([
      loadAllDepartments(),
      loadAllLecturers(),
      loadAllCouncilBatches(),
    ])

    const now = Date.now()
    const res = NextResponse.json({
      configured: true,
      departments,
      lecturers,
      councils,
      departmentsAt: meta.departmentsAt || now,
      lecturersAt: meta.lecturersAt || now,
      councilsAt: meta.councilsAt || now,
      updatedAt: updatedAt || now,
    })
    res.headers.set(
      "Cache-Control",
      "private, max-age=5, stale-while-revalidate=30"
    )
    if (updatedAt) res.headers.set("ETag", `"${updatedAt}"`)
    return res
  } catch (e) {
    console.error("[api/data GET]", e)
    return NextResponse.json(
      { error: "mongo_error", configured: true },
      { status: 502 }
    )
  }
}
