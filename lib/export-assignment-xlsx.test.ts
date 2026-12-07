import { describe, expect, it } from "vitest"
import * as XLSX from "xlsx"

import {
  ASSIGNMENT_EXPORT_HEADERS,
  buildAssignmentWorkbook,
  departmentExportRows,
} from "@/lib/export-assignment-xlsx"
import { readAssignmentWorkbook } from "@/lib/parse-assignment-xlsx"
import {
  parsePeriodPattern,
  parseWeeksPattern,
  periodRangeToPattern,
  weeksLabelToPattern,
} from "@/lib/section-format"
import type { Department } from "@/types/department"
import type { Lecturer } from "@/types/lecturer"

const LECTURERS: Lecturer[] = [
  {
    id: "1",
    staffId: "003777",
    name: "Lê Trọng Nhân",
    role: "Tổ trưởng",
    departmentId: "ktmt",
    guestDepartmentIds: [],
  },
]

/** Hai dòng lấy nguyên từ sheet KTMT của PhancongGD_ToCM.xlsx */
const DEPT: Department = {
  id: "ktmt",
  name: "KTMT",
  fileName: "PhancongGD_ToCM.xlsx",
  uploadedAt: 1,
  sections: [
    {
      day: 5,
      startPeriod: 8,
      endPeriod: 9,
      code: "CO1025",
      courseName: "Thiết kế Luận lý Với HDL",
      group: "CC01",
      capacity: 80,
      room: "C5-401",
      weeksLabel: parseWeeksPattern("123--678---2-45678901----"),
      language: "TA",
      department: "Kỹ thuật Máy tính",
      sheet: "KTMT",
    },
    {
      day: 6,
      startPeriod: 8,
      endPeriod: 12,
      code: "CO1026",
      courseName: "Thiết kế Luận lý với HDL (TN)",
      group: "L01",
      capacity: 40,
      room: "BK.B6-601",
      weeksLabel: parseWeeksPattern("--------------5-7-9-1----"),
      language: "V",
      department: "Kỹ thuật Máy tính",
      sheet: "KTMT",
    },
  ],
  assignments: { "CO1025-CC01": { teacher: "le trong nhan" } },
}

function toBytes(wb: XLSX.WorkBook): ArrayBuffer {
  return XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer
}

describe("dựng lại pattern", () => {
  it("tiết: khớp đúng chuỗi trong file của Khoa", () => {
    expect(periodRangeToPattern(8, 12)).toBe("-------89012----")
    expect(periodRangeToPattern(4, 5)).toBe("---45-----------")
    expect(parsePeriodPattern(periodRangeToPattern(2, 6))).toEqual({
      start: 2,
      end: 6,
    })
  })

  it("tuần: khớp đúng chuỗi trong file của Khoa", () => {
    for (const p of [
      "123--6789-12345678-------",
      "123--678---2-45678901----",
      "--------------5-7-9-1----",
      "------7----2--5-7-9-1----",
    ]) {
      expect(weeksLabelToPattern(parseWeeksPattern(p))).toBe(p)
    }
  })

  it("nhãn tuần trống → ô trống, không bịa lịch", () => {
    expect(weeksLabelToPattern("—")).toBe("")
  })
})

describe("departmentExportRows", () => {
  it("header đúng mẫu và điền MSCB + tên CB theo phân công", () => {
    const rows = departmentExportRows(DEPT, LECTURERS)
    expect(rows[0]).toEqual([...ASSIGNMENT_EXPORT_HEADERS])
    expect(rows[1].slice(0, 4)).toEqual([
      "003777",
      // Phân công gõ lệch dấu → ghi tên chuẩn trong danh sách giảng viên
      "Lê Trọng Nhân",
      5,
      "-------89-------",
    ])
    expect(rows[1][9]).toBe("123--678---2-45678901----")
    // Chưa phân công → hai cột đầu để trống như file gốc
    expect(rows[2].slice(0, 2)).toEqual(["", ""])
  })
})

describe("buildAssignmentWorkbook", () => {
  it("giữ số 0 đầu của MSCB", () => {
    const wb = buildAssignmentWorkbook([DEPT], LECTURERS)
    const cell = wb.Sheets.KTMT.A2
    expect(cell.t).toBe("s")
    expect(cell.v).toBe("003777")
  })

  it("tên sheet hợp lệ và không trùng", () => {
    const wb = buildAssignmentWorkbook(
      [
        { ...DEPT, name: "HT/MMT" },
        { ...DEPT, id: "x", name: "HT/MMT" },
      ],
      LECTURERS
    )
    expect(wb.SheetNames).toEqual(["HT-MMT", "HT-MMT (2)"])
  })

  it("nhập lại được bằng chính parser của app, không mất dữ liệu", () => {
    const parsed = readAssignmentWorkbook(
      toBytes(buildAssignmentWorkbook([DEPT], LECTURERS))
    )
    const back = parsed.bySheet.get("KTMT") ?? []
    expect(parsed.sheets[0].status).toBe("ok")
    expect(back).toHaveLength(2)
    for (const [i, original] of DEPT.sections.entries()) {
      expect(back[i]).toMatchObject({
        day: original.day,
        startPeriod: original.startPeriod,
        endPeriod: original.endPeriod,
        code: original.code,
        courseName: original.courseName,
        group: original.group,
        capacity: original.capacity,
        room: original.room,
        weeksLabel: original.weeksLabel,
        language: original.language,
        department: original.department,
      })
    }
    expect(back[0].teacher).toBe("Lê Trọng Nhân")
    expect(back[1].teacher ?? "").toBe("")
  })
})
