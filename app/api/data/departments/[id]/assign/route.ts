import { NextRequest, NextResponse } from "next/server"

import { guardWrite } from "@/lib/api-guard"
import { departmentsCol, invalidateQueryCache, touchMeta } from "@/lib/mongo"
import { ASSIGNMENT_FIELDS, type Assignment } from "@/types/import"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ id: string }> }

/**
 * Key phân công là `${code}-${group}` — chỉ chữ, số, `-`, `_`, `.`.
 * Bắt buộc validate: key được nối thẳng vào field path của `$set`, nếu để
 * tự do thì client ghi được nhánh lồng nhau tùy ý vào document.
 */
const SECTION_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/

/** PATCH — gán CB giảng dạy cho một nhóm (section key) */
export async function PATCH(request: NextRequest, ctx: Ctx) {
  const denied = guardWrite(request)
  if (denied) return denied

  try {
    const { id } = await ctx.params
    const body = (await request.json()) as {
      key?: unknown
      patch?: Assignment
    }
    if (!id || typeof body.key !== "string" || !body.patch) {
      return NextResponse.json({ error: "invalid_body" }, { status: 400 })
    }
    if (!SECTION_KEY_RE.test(body.key)) {
      return NextResponse.json({ error: "invalid_key" }, { status: 400 })
    }

    const now = Date.now()
    const setFields: Record<string, unknown> = { updatedAt: now }

    /*
     * Lặp theo ASSIGNMENT_FIELDS thay vì viết cứng từng field: thêm một
     * thuộc tính phân công về sau không phải sửa route này nữa. Tên field
     * đến từ một hằng compile-time nên field path của `$set` vẫn an toàn;
     * phần do client cung cấp (`body.key`) đã qua SECTION_KEY_RE ở trên.
     */
    const patch = body.patch as Record<string, unknown>
    let written = 0
    for (const field of ASSIGNMENT_FIELDS) {
      const value = patch[field]
      if (value === undefined) continue
      if (typeof value !== "string") {
        return NextResponse.json({ error: "invalid_patch" }, { status: 400 })
      }
      if (
        field === "componentType" &&
        !["", "LT", "BT", "TN", "BTL", "DA"].includes(value)
      ) {
        return NextResponse.json({ error: "invalid_patch" }, { status: 400 })
      }
      if (
        field === "programType" &&
        !["", "undergraduate", "graduate"].includes(value)
      ) {
        return NextResponse.json({ error: "invalid_patch" }, { status: 400 })
      }
      setFields[`assignments.${body.key}.${field}`] = value
      written++
    }

    /*
     * Không có field nào được nhận → từ chối. Nếu vẫn cho qua thì request
     * rác sẽ bump `updatedAt`, khiến mọi client bỏ đường 304 và tải lại
     * nguyên snapshot cho một thay đổi không tồn tại.
     */
    if (written === 0) {
      return NextResponse.json(
        { error: "empty_patch", allowed: ASSIGNMENT_FIELDS },
        { status: 400 }
      )
    }

    const col = await departmentsCol()

    const result = await col.updateOne({ _id: id }, { $set: setFields })
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "not_found" }, { status: 404 })
    }
    await touchMeta({ departmentsAt: now })
    invalidateQueryCache()
    return NextResponse.json({ ok: true, updatedAt: now })
  } catch (e) {
    console.error("[api/data/departments/id/assign PATCH]", e)
    return NextResponse.json({ error: "mongo_error" }, { status: 502 })
  }
}
