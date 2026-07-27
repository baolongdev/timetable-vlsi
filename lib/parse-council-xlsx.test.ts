import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import {
  councilKindOf,
  importableCouncilSheets,
  mergeCouncils,
  parsePeople,
  parsePerson,
  parseStudents,
  readCouncilWorkbook,
} from "@/lib/parse-council-xlsx"

const FIXTURE = fileURLToPath(
  new URL("./import/__fixtures__/council-sample.xlsx", import.meta.url)
)

function loadFixture() {
  const buf = readFileSync(FIXTURE)
  const ab = buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength
  ) as ArrayBuffer
  return readCouncilWorkbook(ab)
}

describe("parsePerson", () => {
  it("tách MSCB khỏi phần hiển thị, giữ nguyên học hàm học vị", () => {
    expect(parsePerson("004318 - TS. Nguyễn Quốc Minh")).toEqual({
      staffId: "004318",
      display: "TS. Nguyễn Quốc Minh",
    })
    expect(parsePerson("001742 - PGS. TS. Trần Văn Hoài")?.display).toBe(
      "PGS. TS. Trần Văn Hoài"
    )
  })

  it("chấp nhận khoảng trắng thừa quanh dấu gạch", () => {
    expect(parsePerson("004318-TS. A")?.staffId).toBe("004318")
    expect(parsePerson("004318   -   TS. A")?.display).toBe("TS. A")
  })

  it("trả null khi không đúng khuôn, không đoán bừa", () => {
    for (const s of ["", "TS. Không có mã", "abc - def", "12 - quá ngắn"]) {
      expect(parsePerson(s)).toBeNull()
    }
  })
})

describe("parsePeople", () => {
  /**
   * Đây là ca đã từng hỏng: ô «Tập thể hướng dẫn» chứa nhiều giảng viên phân
   * tách bằng xuống dòng. Nếu tầng đọc ô gộp `\n` thành khoảng trắng thì cả
   * danh sách dính thành một người và những người sau biến mất — trên file
   * thật là 141 ô bị ảnh hưởng.
   */
  it("tách nhiều người phân cách bằng xuống dòng", () => {
    const people = parsePeople(
      "001897 - PGS. TS. Trần Ngọc Thịnh\n 004077 - ThS. Huỳnh Phúc Nghị"
    )
    expect(people).toHaveLength(2)
    expect(people.map((p) => p.staffId)).toEqual(["001897", "004077"])
  })

  it("bỏ trùng theo MSCB", () => {
    expect(parsePeople("001897 - A\n001897 - A")).toHaveLength(1)
  })

  it("bỏ qua phần tử không đúng khuôn nhưng giữ phần còn lại", () => {
    const people = parsePeople("rác\n004077 - ThS. Huỳnh Phúc Nghị")
    expect(people).toHaveLength(1)
    expect(people[0].staffId).toBe("004077")
  })
})

describe("parseStudents", () => {
  it("tách MSSV, tên và chương trình đào tạo", () => {
    expect(parseStudents("2252377 - NGUYỄN MINH KHÔI (KHMT - CC)")).toEqual([
      { studentId: "2252377", name: "NGUYỄN MINH KHÔI", program: "KHMT - CC" },
    ])
  })

  it("tách nhiều sinh viên trong cùng một ô", () => {
    const s = parseStudents(
      "2252377 - A (KHMT - CC)\n 2252378 - B (KHMT - CC)\n 2252621 - C (KHMT - CC)"
    )
    expect(s.map((x) => x.studentId)).toEqual(["2252377", "2252378", "2252621"])
  })

  /** Giữ nguyên văn thay vì bỏ đi — mất tên sinh viên là mất dữ liệu thật */
  it("giữ lại phần tử không khớp khuôn dưới dạng tên trần", () => {
    const s = parseStudents("Sinh viên chưa có mã")
    expect(s).toEqual([
      { studentId: "", name: "Sinh viên chưa có mã", program: "" },
    ])
  })
})

describe("councilKindOf", () => {
  it("ưu tiên tên hội đồng hơn tên sheet", () => {
    // Sheet ĐACN-ĐAMH chứa lẫn cả hai loại, chỉ tên HĐ phân biệt được
    expect(
      councilKindOf("HĐ 1A Đồ án môn học kỹ thuật máy tính", "ĐACN-ĐAMH_x")
    ).toBe("ĐAMH")
    expect(councilKindOf("HĐ 1A Đồ án chuyên ngành", "ĐACN-ĐAMH_x")).toBe(
      "ĐACN"
    )
  })

  it("rơi về tên sheet khi tên hội đồng không nói rõ loại", () => {
    expect(councilKindOf("Hội đồng 10CC Khoa học Máy tính", "ĐATN_x")).toBe(
      "ĐATN"
    )
  })
})

describe("readCouncilWorkbook", () => {
  it("gom các dòng đề tài thành hội đồng theo tên + ngày + giờ + phòng", () => {
    const parsed = loadFixture()
    const councils = parsed.bySheet.get("ĐATN_Lichchitiet")!
    // 4 dòng hợp lệ thuộc 3 hội đồng (2 dòng đầu cùng một hội đồng)
    expect(councils).toHaveLength(3)
    const first = councils.find((c) => c.room === "203B9")!
    expect(first.topics).toHaveLength(2)
    expect(first.name).toBe("Hội đồng 1CC Kỹ thuật Máy tính")
  })

  it("quy đổi đúng ngày và giờ dạng số của Excel", () => {
    const c = loadFixture()
      .bySheet.get("ĐATN_Lichchitiet")!
      .find((x) => x.room === "203B9")!
    expect(c.date).toBe("2026-06-08")
    expect(c.startTime).toBe("08:00")
  })

  it("đọc đủ nhiều giảng viên hướng dẫn và nhiều sinh viên", () => {
    const c = loadFixture()
      .bySheet.get("ĐATN_Lichchitiet")!
      .find((x) => x.room === "203B9")!
    const t = c.topics.find((t) => t.code === "HK252-DATN-001")!
    expect(t.supervisors).toHaveLength(2)
    expect(t.students).toHaveLength(3)
    expect(t.reviewer?.staffId).toBe("004319")
  })

  it("đọc được cả ba vai trò của hội đồng", () => {
    const c = loadFixture()
      .bySheet.get("ĐATN_Lichchitiet")!
      .find((x) => x.room === "203B9")!
    expect(c.chair?.staffId).toBe("001742")
    expect(c.secretary?.staffId).toBe("003332")
    expect(c.member?.staffId).toBe("004371")
  })

  /**
   * Cột được phân giải theo TÊN header. Sheet này cố tình chèn thêm cột «Số
   * TT» ở đầu và xáo trộn thứ tự — nếu đọc theo vị trí thì mọi trường sẽ lệch
   * mà vẫn "nhập thành công".
   */
  it("đọc đúng khi thứ tự cột bị xáo và có cột lạ chen vào", () => {
    const councils = loadFixture().bySheet.get("DoiThuTuCot")!
    expect(councils).toHaveLength(1)
    const c = councils[0]
    expect(c.name).toBe("HĐ 1A Đồ án môn học kỹ thuật máy tính")
    expect(c.kind).toBe("ĐAMH")
    expect(c.room).toBe("201B9")
    expect(c.campus).toBe("Cơ sở 1")
    expect(c.date).toBe("2026-06-08")
    expect(c.startTime).toBe("13:30")
    expect(c.topics[0].code).toBe("HK252-DAGD1-132")
    expect(c.chair?.staffId).toBe("002603")
  })

  it("báo rõ sheet thiếu cột bắt buộc thay vì lặng lẽ bỏ qua", () => {
    const sheet = loadFixture().sheets.find((s) => s.name === "DS GV")!
    expect(sheet.status).toBe("header-mismatch")
    expect(sheet.councilCount).toBe(0)
    expect(sheet.missingColumns).toContain("Tên HĐ")
    expect(sheet.missingColumns).toContain("Mã đồ án")
  })

  it("ghi lại từng dòng bị bỏ kèm lý do và số dòng Excel", () => {
    const sheet = loadFixture().sheets.find(
      (s) => s.name === "ĐATN_Lichchitiet"
    )!
    expect(sheet.status).toBe("partial")
    expect(sheet.skippedCount).toBe(2)
    const codes = sheet.issues.map((i) => i.code).sort()
    expect(codes).toEqual(["bad-date", "missing-required"])
    // Dòng trống cuối sheet KHÔNG được tính là lỗi
    expect(sheet.issues.every((i) => i.row > 1)).toBe(true)
  })

  it("chỉ liệt kê sheet nhập được trong importableCouncilSheets", () => {
    const names = importableCouncilSheets(loadFixture()).map((s) => s.name)
    expect(names).toContain("ĐATN_Lichchitiet")
    expect(names).toContain("DoiThuTuCot")
    expect(names).not.toContain("DS GV")
  })
})

describe("mergeCouncils", () => {
  it("gộp đề tài của cùng một hội đồng xuất hiện ở hai sheet", () => {
    const parsed = loadFixture()
    const a = parsed.bySheet.get("ĐATN_Lichchitiet")!
    const merged = mergeCouncils([a, a])
    // Gộp chính nó: số hội đồng và số đề tài không được nhân đôi
    expect(merged).toHaveLength(a.length)
    expect(merged.reduce((n, c) => n + c.topics.length, 0)).toBe(
      a.reduce((n, c) => n + c.topics.length, 0)
    )
  })

  it("sắp xếp theo ngày rồi giờ", () => {
    const parsed = loadFixture()
    const merged = mergeCouncils([
      parsed.bySheet.get("ĐATN_Lichchitiet")!,
      parsed.bySheet.get("DoiThuTuCot")!,
    ])
    const keys = merged.map((c) => `${c.date} ${c.startTime}`)
    expect([...keys].sort()).toEqual(keys)
  })
})
