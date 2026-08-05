import { NextRequest, NextResponse } from "next/server"

import { guardRead, guardWrite } from "@/lib/api-guard"
import {
  departmentToDoc,
  departmentsCol,
  invalidateQueryCache,
  loadAllDepartments,
  touchMeta,
} from "@/lib/mongo"
import type { Department } from "@/types/department"

export const dynamic = "force-dynamic"

/** Assignment key: ${code}-${group} — chữ, số, -, _, . tối đa 64 ký tự */
const ASSIGNMENT_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/

function isDepartment(v: unknown): v is Department {
  if (!v || typeof v !== "object") return false
  const d = v as Department
  return (
    typeof d.id === "string" &&
    d.id.length > 0 &&
    typeof d.name === "string" &&
    Array.isArray(d.sections) &&
    typeof d.assignments === "object" &&
    d.assignments != null
  )
}

/** Validate assignment keys không chứa path traversal */
function hasInvalidAssignmentKeys(dept: Department): boolean {
  return Object.keys(dept.assignments).some(
    (k) => !ASSIGNMENT_KEY_RE.test(k)
  )
}

/**
 * PUT — sync danh sách khoa (cần mật khẩu policy).
 * Xóa khoa vắng mặt khỏi server, vì client đã được xác thực.
 */
export async function PUT(request: NextRequest) {
  const denied = guardWrite(request)
  if (denied) return denied

  try {
    const body = (await request.json()) as { departments?: unknown }
    const list = body.departments
    if (!Array.isArray(list) || !list.every(isDepartment)) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400 })
    }
    if (list.some(hasInvalidAssignmentKeys)) {
      return NextResponse.json(
        { error: "invalid_assignment_key" },
        { status: 400 }
      )
    }

    const now = Date.now()
    const col = await departmentsCol()
    const ids = new Set(list.map((d) => d.id))

    if (ids.size === 0) {
      return NextResponse.json(
        { error: "empty_list_not_allowed" },
        { status: 400 }
      )
    }
    await col.deleteMany({ _id: { $nin: [...ids] } })

    if (list.length > 0) {
      const ops = list.map((d) => ({
        replaceOne: {
          filter: { _id: d.id },
          replacement: departmentToDoc(d, now),
          upsert: true,
        },
      }))
      await col.bulkWrite(ops)
    }

    await touchMeta({ departmentsAt: now })
    invalidateQueryCache()
    return NextResponse.json({
      ok: true,
      updatedAt: now,
      count: list.length,
    })
  } catch (e) {
    console.error("[api/data/departments PUT]", e)
    return NextResponse.json({ error: "mongo_error" }, { status: 502 })
  }
}

/** POST — upsert một khoa (cần mật khẩu policy) */
export async function POST(request: NextRequest) {
  const denied = guardWrite(request)
  if (denied) return denied

  try {
    const body = (await request.json()) as { department?: unknown }
    if (!isDepartment(body.department)) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400 })
    }
    if (hasInvalidAssignmentKeys(body.department)) {
      return NextResponse.json(
        { error: "invalid_assignment_key" },
        { status: 400 }
      )
    }
    const dept = body.department
    const now = Date.now()
    const col = await departmentsCol()
    await col.replaceOne({ _id: dept.id }, departmentToDoc(dept, now), {
      upsert: true,
    })
    await touchMeta({ departmentsAt: now })
    invalidateQueryCache()
    return NextResponse.json({ ok: true, updatedAt: now, id: dept.id })
  } catch (e) {
    console.error("[api/data/departments POST]", e)
    return NextResponse.json({ error: "mongo_error" }, { status: 502 })
  }
}

/** GET — chỉ departments */
export async function GET(request: NextRequest) {
  const denied = guardRead(request)
  if (denied) return denied
  try {
    const departments = await loadAllDepartments()
    const res = NextResponse.json({ departments })
    res.headers.set(
      "Cache-Control",
      "private, max-age=10, stale-while-revalidate=60"
    )
    return res
  } catch (e) {
    console.error("[api/data/departments GET]", e)
    return NextResponse.json({ error: "mongo_error" }, { status: 502 })
  }
}
