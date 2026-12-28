import { describe, expect, it } from "vitest"

import {
  councilsForStaff,
  findCouncilConflicts,
  findSupervisorOverlaps,
  listParticipants,
} from "@/lib/council-conflicts"
import type { Council, CouncilPerson } from "@/types/council"

const P = (staffId: string, display: string): CouncilPerson => ({
  staffId,
  display,
})

const HOAI = P("001742", "PGS. TS. Trần Văn Hoài")
const VAN = P("003332", "TS. Lê Thanh Vân")
const KHUE = P("004371", "TS. Phan Trần Minh Khuê")
const BINH = P("004319", "TS. Võ Tuấn Bình")
/** Người "trung tính" làm uỷ viên mặc định — để test ghi đè vai trò của
 *  KHUE/BINH không vô tình kèm thêm vai Uỷ viên sẵn có của factory */
const TU = P("004352", "ThS. Vũ Ngọc Tú")

let seq = 0
function council(over: Partial<Council> = {}): Council {
  seq += 1
  return {
    id: `hd-${seq}`,
    name: `Hội đồng ${seq}`,
    kind: "ĐATN",
    campus: "Cơ sở 1",
    room: "203B9",
    date: "2026-06-09",
    startTime: "08:00",
    major: "Kỹ thuật Máy tính",
    chair: HOAI,
    secretary: VAN,
    member: TU,
    topics: [],
    ...over,
  }
}

describe("findCouncilConflicts", () => {
  it("không báo gì khi các hội đồng khác ngày hoặc khác giờ", () => {
    const idx = findCouncilConflicts([
      council({ room: "A1" }),
      council({ room: "A2", date: "2026-06-10" }),
      council({ room: "A3", startTime: "13:30" }),
    ])
    expect(idx.conflicts).toHaveLength(0)
    expect(idx.counts.councils).toBe(0)
  })

  /**
   * Đây là quy tắc dễ làm sai nhất. Trường cố ý xếp nhiều hội đồng chung một
   * phòng cùng giờ (sheet «Xinphong» ghi rõ "Gộp HĐ …"). Nếu tính đó là trùng
   * thì bảng cảnh báo ngập báo động giả và không ai còn tin nó nữa.
   */
  it("cùng phòng cùng giờ KHÔNG phải trùng — đó là hội đồng gộp", () => {
    const idx = findCouncilConflicts([
      council({ name: "HĐ 1L Liên ngành", room: "412H6" }),
      council({ name: "HĐ 5L Đồ án chuyên ngành", room: "412H6" }),
    ])
    expect(idx.conflicts).toHaveLength(0)
  })

  it("một người kiêm hai vai trong cùng hội đồng không phải trùng", () => {
    const c = council({
      member: KHUE,
      topics: [
        {
          code: "T1",
          title: "x",
          supervisors: [],
          students: [],
          reviewer: KHUE, // vừa Uỷ viên vừa Phản biện
          language: "Tiếng Việt",
        },
      ],
    })
    const idx = findCouncilConflicts([c])
    expect(idx.conflicts).toHaveLength(0)
  })

  it("cùng người, cùng giờ, khác phòng trong một cơ sở → cảnh báo", () => {
    const idx = findCouncilConflicts([
      council({ room: "203B9", campus: "Cơ sở 1", member: KHUE }),
      council({
        room: "206B10",
        campus: "Cơ sở 1",
        chair: BINH,
        secretary: TU,
        member: KHUE, // KHUE có mặt ở cả hai
      }),
    ])
    const khue = idx.conflicts.find((c) => c.staffId === KHUE.staffId)
    expect(khue).toBeDefined()
    expect(khue!.severity).toBe("warning")
    expect(khue!.councils).toHaveLength(2)
  })

  it("khác cơ sở là mức nặng — không thể di chuyển kịp", () => {
    const idx = findCouncilConflicts([
      council({ room: "203B9", campus: "Cơ sở 1", member: KHUE }),
      council({
        room: "203H1",
        campus: "Cơ sở 2",
        chair: BINH,
        secretary: TU,
        member: KHUE,
      }),
    ])
    const khue = idx.conflicts.find((c) => c.staffId === KHUE.staffId)!
    expect(khue.severity).toBe("error")
    expect(khue.message).toContain("hai cơ sở")
    expect(khue.title).toContain("hai cơ sở")
  })

  it("gom đủ vai trò của người đó ở từng hội đồng vào thông báo", () => {
    const idx = findCouncilConflicts([
      council({ room: "R1", chair: KHUE }),
      council({ room: "R2", chair: BINH, secretary: BINH, member: KHUE }),
    ])
    const khue = idx.conflicts.find((c) => c.staffId === KHUE.staffId)!
    const roles = khue.councils.flatMap((c) => c.roles).sort()
    expect(roles).toEqual(["Chủ tịch", "Uỷ viên"])
  })

  it("đánh chỉ mục được theo hội đồng và theo người", () => {
    const a = council({ id: "a", room: "R1", member: KHUE })
    const b = council({
      id: "b",
      room: "R2",
      chair: BINH,
      secretary: TU,
      member: KHUE,
    })
    const idx = findCouncilConflicts([a, b])
    expect(idx.conflictCouncilIds.has("a")).toBe(true)
    expect(idx.conflictCouncilIds.has("b")).toBe(true)
    expect(idx.byCouncilId.get("a")!.length).toBeGreaterThan(0)
    expect(idx.byStaffId.get(KHUE.staffId)!.length).toBe(1)
  })

  it("xếp ca nặng lên đầu", () => {
    const idx = findCouncilConflicts([
      // cặp cảnh báo (cùng cơ sở)
      council({ room: "W1", campus: "Cơ sở 1", chair: HOAI }),
      council({
        room: "W2",
        campus: "Cơ sở 1",
        chair: HOAI,
        secretary: BINH,
        member: BINH,
      }),
      // cặp nặng (khác cơ sở) cho người khác
      council({
        room: "E1",
        campus: "Cơ sở 1",
        chair: VAN,
        secretary: KHUE,
        member: KHUE,
      }),
      council({
        room: "E2",
        campus: "Cơ sở 2",
        chair: KHUE,
        secretary: BINH,
        member: BINH,
      }),
    ])
    expect(idx.conflicts.length).toBeGreaterThan(1)
    expect(idx.conflicts[0].severity).toBe("error")
  })

  it("đếm đúng số ca nặng, ca cảnh báo và số người bị ảnh hưởng", () => {
    const idx = findCouncilConflicts([
      council({ room: "R1", campus: "Cơ sở 1" }),
      council({ room: "R2", campus: "Cơ sở 2" }),
    ])
    // Cả 3 thành viên đều xuất hiện ở hai hội đồng khác cơ sở
    expect(idx.counts.error).toBe(3)
    expect(idx.counts.warning).toBe(0)
    expect(idx.counts.people).toBe(3)
    expect(idx.counts.councils).toBe(2)
  })

  /**
   * Quy tắc nghiệp vụ: GVHD không bắt buộc dự buổi bảo vệ của sinh viên mình,
   * nên trùng giờ ở vai hướng dẫn KHÔNG phải xung đột. Nếu tính vào thì trên
   * file thật số ca nhảy từ 13 lên 63 và 49/76 hội đồng bị bôi đỏ.
   */
  it("KHÔNG tính giảng viên hướng dẫn là xung đột", () => {
    const a = council({
      room: "R1",
      chair: HOAI,
      secretary: VAN,
      member: TU,
      topics: [
        {
          code: "T",
          title: "x",
          supervisors: [BINH],
          students: [],
          language: "Tiếng Việt",
        },
      ],
    })
    const b = council({
      room: "R2",
      chair: KHUE,
      secretary: TU,
      member: TU,
      topics: [
        {
          code: "T2",
          title: "y",
          supervisors: [BINH],
          students: [],
          language: "Tiếng Việt",
        },
      ],
    })
    const idx = findCouncilConflicts([a, b])
    // BINH chỉ hướng dẫn ở cả hai → không tính
    expect(idx.byStaffId.has(BINH.staffId)).toBe(false)
    // TU giữ vai bắt buộc ở cả hai → có tính
    expect(idx.byStaffId.has(TU.staffId)).toBe(true)
  })

  it("vẫn tính phản biện — đó là vai bắt buộc có mặt", () => {
    const a = council({
      room: "R1",
      chair: HOAI,
      secretary: VAN,
      member: TU,
      topics: [
        {
          code: "T",
          title: "x",
          supervisors: [],
          students: [],
          reviewer: BINH,
          language: "Tiếng Việt",
        },
      ],
    })
    const b = council({
      room: "R2",
      chair: BINH,
      secretary: KHUE,
      member: KHUE,
    })
    const idx = findCouncilConflicts([a, b])
    expect(idx.byStaffId.has(BINH.staffId)).toBe(true)
  })

  it("giữ vai bắt buộc ở một hội đồng, chỉ hướng dẫn ở hội đồng kia → không trùng", () => {
    const a = council({ room: "R1", chair: BINH, secretary: VAN, member: TU })
    const b = council({
      room: "R2",
      chair: HOAI,
      secretary: KHUE,
      member: KHUE,
      topics: [
        {
          code: "T",
          title: "x",
          supervisors: [BINH], // chỉ hướng dẫn → vắng được
          students: [],
          language: "Tiếng Việt",
        },
      ],
    })
    expect(findCouncilConflicts([a, b]).byStaffId.has(BINH.staffId)).toBe(false)
  })
})

describe("findSupervisorOverlaps", () => {
  it("vẫn báo riêng khi GVHD có sinh viên bảo vệ cùng lúc ở hai phòng", () => {
    const a = council({
      room: "R1",
      topics: [
        {
          code: "T",
          title: "x",
          supervisors: [BINH],
          students: [],
          language: "Tiếng Việt",
        },
      ],
    })
    const b = council({
      room: "R2",
      topics: [
        {
          code: "T2",
          title: "y",
          supervisors: [BINH],
          students: [],
          language: "Tiếng Việt",
        },
      ],
    })
    const overlaps = findSupervisorOverlaps([a, b])
    expect(overlaps).toHaveLength(1)
    expect(overlaps[0].staffId).toBe(BINH.staffId)
    expect(overlaps[0].councils).toHaveLength(2)
  })

  it("cùng phòng thì không báo — đứng nguyên một chỗ", () => {
    const mk = () =>
      council({
        room: "SAME",
        topics: [
          {
            code: "T",
            title: "x",
            supervisors: [BINH],
            students: [],
            language: "Tiếng Việt",
          },
        ],
      })
    expect(findSupervisorOverlaps([mk(), mk()])).toHaveLength(0)
  })
})

describe("councilsForStaff", () => {
  it("trả về mọi hội đồng của một người kèm vai trò, sắp theo ngày giờ", () => {
    const later = council({ id: "l", date: "2026-06-10", chair: KHUE })
    const earlier = council({ id: "e", date: "2026-06-08", member: KHUE })
    const none = council({
      id: "n",
      chair: BINH,
      secretary: BINH,
      member: BINH,
    })
    const rows = councilsForStaff([later, none, earlier], KHUE.staffId)
    expect(rows.map((r) => r.council.id)).toEqual(["e", "l"])
    expect(rows[0].roles).toEqual(["Uỷ viên"])
    expect(rows[1].roles).toEqual(["Chủ tịch"])
  })

  it("gộp nhiều vai trò trong cùng một hội đồng thành một dòng", () => {
    const c = council({
      chair: KHUE,
      topics: [
        {
          code: "T",
          title: "x",
          supervisors: [KHUE],
          students: [],
          language: "Tiếng Việt",
        },
      ],
    })
    const rows = councilsForStaff([c], KHUE.staffId)
    expect(rows).toHaveLength(1)
    expect([...rows[0].roles].sort()).toEqual(["Chủ tịch", "Hướng dẫn"])
  })

  it("trả mảng rỗng cho người không có hội đồng nào", () => {
    expect(councilsForStaff([council()], "999999")).toEqual([])
  })
})

describe("listParticipants", () => {
  it("liệt kê từng người kèm số buổi phải dự", () => {
    const a = council({ id: "a", room: "R1", member: KHUE })
    const b = council({
      id: "b",
      room: "R2",
      chair: KHUE,
      secretary: KHUE,
      member: BINH,
    })
    const people = listParticipants([a, b])
    const khue = people.find((p) => p.staffId === KHUE.staffId)!
    // KHUE là Uỷ viên ở a, Chủ tịch + Thư ký ở b → 2 buổi
    expect(khue.councilCount).toBe(2)
    expect(people.map((p) => p.display)).toEqual(
      [...people.map((p) => p.display)].sort((x, y) => x.localeCompare(y, "vi"))
    )
  })
})
