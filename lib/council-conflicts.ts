import { formatISODateVi } from "@/lib/excel-date"
import {
  councilMembers,
  isBindingRole,
  type Council,
  type CouncilPerson,
  type CouncilRole,
} from "@/types/council"

/**
 * Dò trùng lịch hội đồng bảo vệ.
 *
 * Quy tắc rút ra từ chính dữ liệu thật, KHÔNG phải suy diễn:
 *
 * - Chỉ xét các vai BẮT BUỘC có mặt (Chủ tịch, Thư ký, Uỷ viên, Phản biện).
 *   Giảng viên hướng dẫn đứng ngoài — xem `BINDING_COUNCIL_ROLES`. Gộp GVHD
 *   vào làm số ca trên file thật nhảy từ 13 lên 63 và bôi đỏ 49/76 hội đồng.
 * - Cùng người, cùng ngày, cùng giờ bắt đầu, ở HAI PHÒNG KHÁC NHAU → trùng.
 * - Cùng phòng thì KHÔNG tính. Trường tổ chức nhiều hội đồng chung một phòng
 *   một cách có chủ ý; sheet «Xinphong» ghi rõ ghi chú "Gộp HĐ 1L Liên ngành
 *   và HĐ 5L Đồ án chuyên ngành". Coi đó là lỗi sẽ ngập cảnh báo giả.
 * - Một người kiêm hai vai trong CÙNG một hội đồng (vừa Uỷ viên vừa Phản
 *   biện) cũng không phải trùng — chuyện bình thường.
 * - Khác CƠ SỞ thì nặng hơn hẳn khác phòng: không ai đi từ Cơ sở 1 sang Cơ sở
 *   2 giữa hai buổi cùng khung giờ được.
 *
 * Đối chiếu trên file thật (76 hội đồng): 13 ca trùng, trong đó 2 ca khác cơ sở.
 */
export type CouncilConflictSeverity = "error" | "warning"

export type ConflictingCouncil = {
  id: string
  name: string
  room: string
  campus: string
  /** Các vai trò người đó đảm nhiệm trong hội đồng này */
  roles: CouncilRole[]
}

export type CouncilConflict = {
  staffId: string
  /** Tên hiển thị, lấy từ lần xuất hiện đầu */
  display: string
  date: string
  startTime: string
  severity: CouncilConflictSeverity
  councils: ConflictingCouncil[]
  /** Một dòng ngắn cho tooltip / badge */
  title: string
  /** Giải thích đầy đủ, nhiều dòng */
  message: string
}

export type CouncilConflictIndex = {
  conflicts: CouncilConflict[]
  byCouncilId: Map<string, CouncilConflict[]>
  byStaffId: Map<string, CouncilConflict[]>
  conflictCouncilIds: Set<string>
  counts: {
    error: number
    warning: number
    /** Số hội đồng có ít nhất một người bị trùng */
    councils: number
    /** Số người bị trùng (không trùng lặp) */
    people: number
  }
}

/** Vai trò của một người trong một hội đồng cụ thể */
type Slot = {
  council: Council
  person: CouncilPerson
  roles: Set<CouncilRole>
}

function buildMessage(c: Omit<CouncilConflict, "title" | "message">): {
  title: string
  message: string
} {
  const when = `${formatISODateVi(c.date)} lúc ${c.startTime}`
  const crossCampus = c.severity === "error"
  const title = crossCampus
    ? `${c.display} bị xếp ở hai cơ sở cùng lúc`
    : `${c.display} bị xếp ${c.councils.length} hội đồng cùng lúc`

  const lines = [
    `${c.display} (MSCB ${c.staffId}) có ${c.councils.length} hội đồng cùng ${when}:`,
    ...c.councils.map(
      (x, i) =>
        `${i + 1}) ${x.name} — phòng ${x.room || "chưa có"}${
          x.campus ? `, ${x.campus}` : ""
        } [${x.roles.join(", ")}]`
    ),
    crossCampus
      ? "Hai buổi ở hai cơ sở khác nhau — không thể di chuyển kịp."
      : "Các buổi ở phòng khác nhau nên không thể dự cùng lúc.",
  ]
  return { title, message: lines.join("\n") }
}

export function findCouncilConflicts(
  councils: Council[]
): CouncilConflictIndex {
  // Gom theo (người, ngày, giờ) — O(n·số thành viên), không phải O(n²)
  const buckets = new Map<string, Slot[]>()

  for (const council of councils) {
    // Gộp các vai trò của cùng một người trong cùng hội đồng vào một slot.
    // Chỉ lấy vai bắt buộc có mặt: người chỉ đứng tên hướng dẫn thì vắng được.
    const perPerson = new Map<string, Slot>()
    for (const { person, role } of councilMembers(council)) {
      if (!isBindingRole(role)) continue
      let slot = perPerson.get(person.staffId)
      if (!slot) {
        slot = { council, person, roles: new Set() }
        perPerson.set(person.staffId, slot)
      }
      slot.roles.add(role)
    }
    for (const slot of perPerson.values()) {
      const key = `${slot.person.staffId}|${council.date}|${council.startTime}`
      const list = buckets.get(key)
      if (list) list.push(slot)
      else buckets.set(key, [slot])
    }
  }

  const conflicts: CouncilConflict[] = []

  for (const [key, slots] of buckets) {
    // Cùng phòng = hội đồng gộp, không tính là trùng
    const rooms = new Set(slots.map((s) => s.council.room))
    if (slots.length < 2 || rooms.size < 2) continue

    const [staffId, date, startTime] = key.split("|")
    const campuses = new Set(slots.map((s) => s.council.campus).filter(Boolean))
    const severity: CouncilConflictSeverity =
      campuses.size > 1 ? "error" : "warning"

    const base = {
      staffId,
      display: slots[0].person.display,
      date,
      startTime,
      severity,
      councils: slots.map((s) => ({
        id: s.council.id,
        name: s.council.name,
        room: s.council.room,
        campus: s.council.campus,
        roles: [...s.roles],
      })),
    }
    conflicts.push({ ...base, ...buildMessage(base) })
  }

  // Nặng trước, rồi theo ngày/giờ để danh sách ổn định giữa các lần render
  conflicts.sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1) ||
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      a.display.localeCompare(b.display, "vi")
  )

  const byCouncilId = new Map<string, CouncilConflict[]>()
  const byStaffId = new Map<string, CouncilConflict[]>()
  const conflictCouncilIds = new Set<string>()

  for (const c of conflicts) {
    const forStaff = byStaffId.get(c.staffId) ?? []
    forStaff.push(c)
    byStaffId.set(c.staffId, forStaff)

    for (const x of c.councils) {
      conflictCouncilIds.add(x.id)
      const forCouncil = byCouncilId.get(x.id) ?? []
      forCouncil.push(c)
      byCouncilId.set(x.id, forCouncil)
    }
  }

  return {
    conflicts,
    byCouncilId,
    byStaffId,
    conflictCouncilIds,
    counts: {
      error: conflicts.filter((c) => c.severity === "error").length,
      warning: conflicts.filter((c) => c.severity === "warning").length,
      councils: conflictCouncilIds.size,
      people: byStaffId.size,
    },
  }
}

/** Một dòng lịch cá nhân: hội đồng + các vai trò của người đó */
export type PersonalCouncilEntry = {
  council: Council
  roles: CouncilRole[]
}

/**
 * GVHD có sinh viên bảo vệ ở nhiều hội đồng cùng lúc.
 *
 * Tách khỏi `findCouncilConflicts` là có chủ ý: đây KHÔNG phải lỗi xếp lịch,
 * GVHD không bắt buộc dự. Nhưng người trong cuộc vẫn muốn biết để chọn sẽ có
 * mặt ở buổi nào, nên vẫn trả về — chỉ là ở một danh sách riêng, hiển thị nhẹ.
 */
export type SupervisorOverlap = {
  staffId: string
  display: string
  date: string
  startTime: string
  councils: { id: string; name: string; room: string; campus: string }[]
}

export function findSupervisorOverlaps(
  councils: Council[]
): SupervisorOverlap[] {
  const buckets = new Map<
    string,
    { person: CouncilPerson; councils: Map<string, Council> }
  >()

  for (const council of councils) {
    for (const { person, role } of councilMembers(council)) {
      if (role !== "Hướng dẫn") continue
      const key = `${person.staffId}|${council.date}|${council.startTime}`
      let b = buckets.get(key)
      if (!b) {
        b = { person, councils: new Map() }
        buckets.set(key, b)
      }
      b.councils.set(council.id, council)
    }
  }

  const out: SupervisorOverlap[] = []
  for (const [key, b] of buckets) {
    const list = [...b.councils.values()]
    // Cùng phòng = hội đồng gộp, đứng cùng chỗ nên không phải chạy đi đâu
    if (list.length < 2 || new Set(list.map((c) => c.room)).size < 2) continue
    const [staffId, date, startTime] = key.split("|")
    out.push({
      staffId,
      display: b.person.display,
      date,
      startTime,
      councils: list.map((c) => ({
        id: c.id,
        name: c.name,
        room: c.room,
        campus: c.campus,
      })),
    })
  }

  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startTime.localeCompare(b.startTime) ||
      a.display.localeCompare(b.display, "vi")
  )
}

/**
 * Lịch của một người theo MSCB — chính là thứ sheet «Lich-ca-nhan_tonghop»
 * trong file gốc bỏ trống.
 */
export function councilsForStaff(
  councils: Council[],
  staffId: string
): PersonalCouncilEntry[] {
  const out: PersonalCouncilEntry[] = []
  for (const council of councils) {
    const roles = new Set<CouncilRole>()
    for (const { person, role } of councilMembers(council)) {
      if (person.staffId === staffId) roles.add(role)
    }
    if (roles.size > 0) out.push({ council, roles: [...roles] })
  }
  return out.sort(
    (a, b) =>
      a.council.date.localeCompare(b.council.date) ||
      a.council.startTime.localeCompare(b.council.startTime) ||
      a.council.name.localeCompare(b.council.name, "vi")
  )
}

/** Mọi người xuất hiện trong danh sách hội đồng, kèm số buổi phải dự */
export type CouncilParticipant = {
  staffId: string
  display: string
  councilCount: number
  roles: CouncilRole[]
}

export function listParticipants(councils: Council[]): CouncilParticipant[] {
  const map = new Map<
    string,
    { display: string; councils: Set<string>; roles: Set<CouncilRole> }
  >()

  for (const council of councils) {
    for (const { person, role } of councilMembers(council)) {
      let entry = map.get(person.staffId)
      if (!entry) {
        entry = {
          display: person.display,
          councils: new Set(),
          roles: new Set(),
        }
        map.set(person.staffId, entry)
      }
      entry.councils.add(council.id)
      entry.roles.add(role)
    }
  }

  return [...map.entries()]
    .map(([staffId, v]) => ({
      staffId,
      display: v.display,
      councilCount: v.councils.size,
      roles: [...v.roles],
    }))
    .sort((a, b) => a.display.localeCompare(b.display, "vi"))
}
