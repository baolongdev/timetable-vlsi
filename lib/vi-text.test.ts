import { describe, expect, it } from "vitest"

import { normalizeVi, slugifyVi, teacherKey } from "@/lib/vi-text"

describe("normalizeVi", () => {
  it("bỏ dấu thanh và dấu phụ tiếng Việt", () => {
    expect(normalizeVi("Lê Trọng Nhân")).toBe("le trong nhan")
  })

  it("chuyển đ → d", () => {
    expect(normalizeVi("Đoàn Minh Vững")).toBe("doan minh vung")
  })

  it("gộp khoảng trắng và cắt hai đầu", () => {
    expect(normalizeVi("  Lê   Trọng  Nhân ")).toBe("le trong nhan")
  })

  it("chuỗi rỗng cho chuỗi rỗng", () => {
    expect(normalizeVi("")).toBe("")
  })
})

describe("teacherKey", () => {
  /**
   * Ca cốt lõi của toàn bộ vấn đề danh tính giảng viên.
   *
   * Tên trong file Excel do bộ phận khác gõ, thường không dấu. Nếu hai cách
   * viết cho ra hai khoá khác nhau thì cùng một người bị coi là hai người:
   * mất badge MSCB, rơi vào nhóm "Khác", khác màu avatar, và nghiêm trọng
   * nhất là bộ dò trùng lịch KHÔNG phát hiện họ bị xếp hai lớp cùng giờ.
   */
  it("hai cách viết của cùng một người cho CÙNG một khoá", () => {
    expect(teacherKey("Le Trong Nhan")).toBe(teacherKey("Lê Trọng Nhân"))
  })

  it("khác hoa thường vẫn cùng khoá", () => {
    expect(teacherKey("TRẦN NGỌC THỊNH")).toBe(teacherKey("Trần Ngọc Thịnh"))
  })

  it("hai người khác nhau vẫn khác khoá", () => {
    expect(teacherKey("Trần Ngọc Thịnh")).not.toBe(
      teacherKey("Trần Ngọc Thanh")
    )
  })
})

describe("slugifyVi", () => {
  it.each([
    ["Kỹ thuật Máy tính", "ky-thuat-may-tinh"],
    ["KTMT", "ktmt"],
    ["Khoa Quản lý", "khoa-quan-ly"],
    ["Tổ VLSI", "to-vlsi"],
    ["Điện tử", "dien-tu"],
  ])("%s → %s", (input, expected) => {
    expect(slugifyVi(input)).toBe(expected)
  })

  it("chuỗi không còn ký tự nào dùng được → fallback", () => {
    expect(slugifyVi("!!!", "khoa")).toBe("khoa")
    expect(slugifyVi("", "khoa")).toBe("khoa")
  })

  it("không để lại gạch ở hai đầu", () => {
    expect(slugifyVi("  -- Tổ VLSI -- ")).toBe("to-vlsi")
  })
})
