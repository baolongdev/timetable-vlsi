import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"
import * as XLSX from "xlsx"

import {
  canonicalHeader,
  findHeaderRow,
  normalizeHeaderCell,
  resolveColumns,
} from "@/lib/import/column-map"
import { readAssignmentWorkbook } from "@/lib/parse-assignment-xlsx"
import { findScheduleConflicts } from "@/lib/schedule-conflicts"
import { buildDeptSchedules } from "@/lib/schedule-builder"
import type { Department } from "@/types/department"
import type { ImportedSection } from "@/types/import"

const FIXTURE = fileURLToPath(
  new URL("./__fixtures__/assignment-sample.xlsx", import.meta.url)
)

function loadFixture() {
  const buf = readFileSync(FIXTURE)
  const ab = buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength
  ) as ArrayBuffer
  return readAssignmentWorkbook(ab)
}

const FULL_HEADER = [
  "Cán bộ phụ trách",
  "Cán bộ giảng dạy",
  "Thứ",
  "Tiết",
  "MMH",
  "Tên môn học",
  "Nhóm",
  "Sĩ số",
  "Phòng",
  "Tuần học",
  "NN",
  "Tổ chuyên môn",
]

describe("resolveColumns", () => {
  it("dò đúng chỉ số của mọi cột trong header chuẩn", () => {
    const r = resolveColumns(FULL_HEADER)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.index).toMatchObject({
      lead: 0,
      teacher: 1,
      day: 2,
      periodPattern: 3,
      code: 4,
      courseName: 5,
      group: 6,
      capacity: 7,
      room: 8,
      weeksPattern: 9,
      language: 10,
      department: 11,
    })
  })

  it("chèn cột ở đầu chỉ làm dịch chỉ số, không làm sai trường", () => {
    const r = resolveColumns(["STT", ...FULL_HEADER])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.index.code).toBe(5)
    expect(r.index.group).toBe(7)
  })

  it("đổi thứ tự cột không ảnh hưởng", () => {
    const r = resolveColumns([...FULL_HEADER].reverse())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.index.day).toBe(FULL_HEADER.length - 1 - 2)
  })

  it("chấp nhận alias viết tắt", () => {
    const r = resolveColumns(["CBGD", "Thứ", "Tiết", "MSMH", "Nhóm lớp"])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.index.teacher).toBe(0)
    expect(r.index.code).toBe(3)
    expect(r.index.group).toBe(4)
  })

  it("thiếu cột bắt buộc → báo đúng tên cột thiếu, không đoán", () => {
    const r = resolveColumns(["Thứ", "Tiết", "MMH", "Nhóm"])
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.missing).toEqual([canonicalHeader("teacher")])
    expect(r.found).toContain("Thứ")
  })

  it("bỏ qua non-breaking space và khoảng trắng thừa trong header", () => {
    const r = resolveColumns([
      "  Cán bộ giảng dạy ",
      "Thứ",
      "Tiết",
      "MMH",
      "Nhóm",
    ])
    expect(r.ok).toBe(true)
  })

  it("khớp không phân biệt hoa thường", () => {
    const r = resolveColumns(["cán bộ giảng dạy", "THỨ", "tiết", "mmh", "nhóm"])
    expect(r.ok).toBe(true)
  })
})

describe("normalizeHeaderCell", () => {
  it("null/undefined → chuỗi rỗng", () => {
    expect(normalizeHeaderCell(null)).toBe("")
    expect(normalizeHeaderCell(undefined)).toBe("")
  })

  it("gộp khoảng trắng liên tiếp", () => {
    expect(normalizeHeaderCell("  a   b  ")).toBe("a b")
  })
})

describe("findHeaderRow", () => {
  it("tìm được header nằm ở dòng thứ hai (có dòng tiêu đề phía trên)", () => {
    const rows = [["BẢNG PHÂN CÔNG GIẢNG DẠY HK1"], FULL_HEADER, []]
    const { rowIndex, result } = findHeaderRow(rows)
    expect(rowIndex).toBe(1)
    expect(result.ok).toBe(true)
  })

  it("không có header nào khớp → trả về lần thử thiếu ít cột nhất", () => {
    const { result } = findHeaderRow([["Ghi chú"], ["abc"]])
    expect(result.ok).toBe(false)
  })
})

describe("golden fixture — chống hồi quy lệch cột", () => {
  const parsed = loadFixture()

  const sheet = (name: string) => {
    const s = parsed.sheets.find((x) => x.name === name)
    if (!s) throw new Error(`không có sheet ${name}`)
    return s
  }

  /** Bỏ trường `sheet` để so nội dung giữa các sheet khác tên */
  const contentOf = (name: string) =>
    (parsed.bySheet.get(name) ?? []).map((s) => {
      const rest: Partial<ImportedSection> = { ...s }
      delete rest.sheet
      return rest
    })

  it("sheet chuẩn đọc được 5 nhóm hợp lệ", () => {
    expect(sheet("KTMT").rowCount).toBe(5)
  })

  it("5 dòng sai bị bỏ VÀ được báo cáo, không im lặng", () => {
    const s = sheet("KTMT")
    expect(s.skippedCount).toBe(5)
    expect(s.status).toBe("partial")
    const codes = s.issues.map((i) => i.code).sort()
    expect(codes).toEqual([
      "bad-day",
      "bad-day",
      "bad-period-pattern",
      "missing-required",
      "missing-required",
    ])
  })

  it("issue trỏ đúng số dòng Excel và giữ giá trị thô", () => {
    const badDay = sheet("KTMT").issues.find((i) => i.code === "bad-day")
    expect(badDay?.column).toBe("Thứ")
    expect(badDay?.raw).toBe("1")
    expect(badDay?.row).toBeGreaterThan(1)
  })

  /**
   * ĐÂY LÀ TEST QUAN TRỌNG NHẤT CỦA FILE.
   *
   * Trước khi đọc theo tên header, sheet chèn cột «Số TC» vẫn qua được
   * validation (vì «Thứ»/«Tiết» chưa dịch chỗ) rồi nhận 9 dòng với mã môn =
   * "3" (số tín chỉ), nhóm = tên môn, phòng = sĩ số, và chuỗi phòng
   * "C5-503" bị đọc thành pattern tuần "1–2, 4–6". Giao diện báo thành công.
   */
  it("chèn cột «Số TC» giữa bảng cho kết quả GIỐNG HỆT sheet chuẩn", () => {
    expect(contentOf("KTMT_ThemCotSoTC")).toEqual(contentOf("KTMT"))
  })

  it("chèn cột «STT» ở đầu cho kết quả GIỐNG HỆT sheet chuẩn", () => {
    expect(contentOf("KTMT_ThemCotSTT")).toEqual(contentOf("KTMT"))
  })

  it("mã môn không bao giờ là số tín chỉ (bằng chứng lệch cột cũ)", () => {
    for (const name of ["KTMT", "KTMT_ThemCotSTT", "KTMT_ThemCotSoTC"]) {
      for (const s of parsed.bySheet.get(name) ?? []) {
        expect(s.code).toMatch(/^CO\d+$/)
        expect(s.group).not.toBe("Hệ thống số")
      }
    }
  })

  it("sheet không phải phân công → header-mismatch kèm lý do, không phải im lặng", () => {
    const s = sheet("GhiChu")
    expect(s.status).toBe("header-mismatch")
    expect(s.rowCount).toBe(0)
    expect(s.missingColumns?.length).toBeGreaterThan(0)
    expect(parsed.bySheet.has("GhiChu")).toBe(false)
  })

  it("nhãn tuần được parse đúng, không phải từ chuỗi phòng", () => {
    const rows = parsed.bySheet.get("KTMT") ?? []
    expect(rows[0].weeksLabel).toBe("1–7, 9–16")
    expect(rows[0].room).toBe("C5-503")
  })

  it("end-to-end: fixture → Schedule → dò trùng lịch cho số ổn định", () => {
    const dept: Department = {
      id: "ktmt",
      name: "KTMT",
      fileName: "assignment-sample.xlsx",
      uploadedAt: 0,
      sections: parsed.bySheet.get("KTMT") ?? [],
      assignments: {},
    }
    const schedules = buildDeptSchedules(dept)
    expect(schedules).toHaveLength(5)
    // Mọi ngày phải nằm trong 1..7 sau khi quy đổi
    expect(schedules.every((s) => s.day >= 1 && s.day <= 7)).toBe(true)

    const idx = findScheduleConflicts(schedules)
    // CO1023-L01 (Thứ 4, tiết 3–4) và CO1023-A01 (Thứ 4, tiết 11–12) không
    // trùng tiết; không cặp nào cùng người + cùng giờ trong fixture
    expect(idx.counts.lecturer).toBe(0)
    expect(idx.counts.room).toBe(0)
  })
})

describe("header tuần của file 262_KTMT", () => {
  it("đọc mẫu tuần từ cột «Lịch học (tuần)»", () => {
    const wb = XLSX.utils.book_new()
    const sheet = XLSX.utils.aoa_to_sheet([
      [
        "Mã số CB",
        "Họ và tên CB",
        "Thứ",
        "Tiết",
        "MMH",
        "Tên môn học",
        "Nhóm",
        "Sĩ số",
        "Phòng",
        "Lịch học (tuần)",
        "Ngôn ngữ",
        "Tổ chuyên môn",
      ],
      [
        "",
        "",
        2,
        "-23456----------",
        "CO1026",
        "Thiết kế Luận lý với HDL (TN)",
        "CC04",
        40,
        "C5-202",
        "-------------4-6-8-0-----",
        "TA",
        "Kỹ thuật Máy tính",
      ],
      [
        "",
        "",
        2,
        "-23456----------",
        "CO2008",
        "Kiến trúc Máy tính (Th)",
        "CC04",
        40,
        "C5-202",
        "----------1-3-5-7--------",
        "TA",
        "Kỹ thuật Máy tính",
      ],
    ])
    XLSX.utils.book_append_sheet(wb, sheet, "Sheet1")

    const bytes = XLSX.write(wb, { bookType: "xlsx", type: "array" })
    const data =
      bytes instanceof ArrayBuffer
        ? bytes
        : (bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ) as ArrayBuffer)
    const parsed = readAssignmentWorkbook(data)
    const sections = parsed.bySheet.get("Sheet1") ?? []

    expect(sections.map((section) => section.weeksLabel)).toEqual([
      "14, 16, 18, 20",
      "11, 13, 15, 17",
    ])
  })
})
