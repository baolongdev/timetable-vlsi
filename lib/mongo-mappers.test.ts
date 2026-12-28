import { describe, expect, it } from "vitest"

import {
  departmentToDoc,
  docToDepartment,
  docToLecturer,
  lecturerToDoc,
  type LecturerDoc,
  type StoredLecturerDoc,
} from "@/lib/mongo-mappers"
import type { Department } from "@/types/department"
import type { Lecturer } from "@/types/lecturer"

/**
 * Các test này canh đúng một lỗi: mapper domain ↔ document ĐÁNH RƠI một field.
 *
 * Đó là commit `2e7a6ac` ngoài đời thực — `departmentId` khi ấy là optional
 * nên `lecturerToDoc()` bỏ quên nó vẫn biên dịch sạch; field bị lược lúc push,
 * vòng poll kéo bản thiếu field về, LWW ghi đè, dữ liệu bay trên mọi máy.
 *
 * Kiểu `Exact<T>` đã chặn ở tầng biên dịch. Đây là lớp thứ hai, và quan trọng
 * hơn: phép so KHOÁ bên dưới sẽ đỏ khi ai đó thêm field mới vào entity, buộc
 * người thêm phải nhìn lại đường đi persistence thay vì để nó trôi.
 */

/** Mọi field đều mang một giá trị riêng biệt để phát hiện gán nhầm chỗ */
const FULL_LECTURER: Lecturer = {
  id: "7",
  staffId: "3777",
  name: "Lê Trọng Nhân",
  role: "Tổ trưởng",
  departmentId: "ktmt",
  guestDepartmentIds: ["cnpm", "khmt"],
  email: "nhan@example.edu.vn",
  phone: "0900000007",
  note: "Ghi chú kiểm thử",
}

const FULL_DEPARTMENT: Department = {
  id: "ktmt",
  routeAliases: ["ky-thuat-may-tinh"],
  name: "KTMT",
  fileName: "phancong-2026.xlsx",
  uploadedAt: 1_700_000_000_000,
  sections: [
    {
      teacher: "Lê Trọng Nhân",
      day: 3,
      startPeriod: 2,
      endPeriod: 4,
      code: "CO1023",
      courseName: "Hệ thống số",
      group: "L01",
      capacity: 120,
      room: "H6-305",
      weeksLabel: "1–7, 9–16",
      language: "V",
      department: "KTMT",
      sheet: "KTMT",
    },
  ],
  assignments: { "CO1023-L01": { teacher: "Lê Trọng Nhân" } },
}

describe("lecturer mapper", () => {
  it("giữ nguyên mọi field qua vòng domain → doc → domain", () => {
    const doc = lecturerToDoc(FULL_LECTURER, 123)
    expect(docToLecturer(doc)).toEqual(FULL_LECTURER)
  })

  it("ghi đúng khoá của document — thêm field mới phải cập nhật danh sách này", () => {
    const doc = lecturerToDoc(FULL_LECTURER, 123)
    expect(Object.keys(doc).sort()).toEqual(
      [
        "_id",
        "departmentId",
        "email",
        "guestDepartmentIds",
        "id",
        "name",
        "note",
        "phone",
        "role",
        "staffId",
        "updatedAt",
      ].sort()
    )
  })

  it("field optional bỏ trống vẫn tồn tại dưới dạng khoá, không biến mất", () => {
    const sparse: Lecturer = {
      ...FULL_LECTURER,
      email: undefined,
      phone: undefined,
      note: undefined,
    }
    const doc = lecturerToDoc(sparse, 1)
    // Có mặt nhưng undefined — khác hẳn với "khoá không tồn tại"
    expect("email" in doc).toBe(true)
    expect(doc.email).toBeUndefined()
    expect(docToLecturer(doc)).toEqual(sparse)
  })

  it("doc cũ thiếu field vẫn đọc ra giá trị mặc định an toàn", () => {
    // Doc ghi bởi bản cũ, trước khi có staffId/departmentId/guestDepartmentIds
    const legacy = {
      _id: "7",
      id: "7",
      name: "Lê Trọng Nhân",
      role: "Giảng viên",
      updatedAt: 1,
    } as unknown as LecturerDoc

    const l = docToLecturer(legacy)
    expect(l.staffId).toBe("")
    expect(l.departmentId).toBe("")
    expect(l.guestDepartmentIds).toEqual([])
  })

  it("_id luôn bằng id — khoá chính Mongo không được lệch khỏi id domain", () => {
    expect(lecturerToDoc(FULL_LECTURER, 1)._id).toBe(FULL_LECTURER.id)
  })

  /**
   * Driver Mongo ghi `undefined` thành `null`. Nếu mapper để `null` lọt vào
   * tầng domain thì vân tay của store (JSON.stringify) sẽ lệch giữa local và
   * server mãi mãi — `{}` so với `{"email":null}` — và người dùng nhận toast
   * «Có cập nhật mới» giả sau mỗi lần sửa một giảng viên có email trống.
   */
  it("quy null của Mongo về undefined cho field optional", () => {
    const fromMongo: StoredLecturerDoc = {
      _id: "7",
      id: "7",
      staffId: "3777",
      name: "Lê Trọng Nhân",
      role: "Tổ trưởng",
      departmentId: "ktmt",
      guestDepartmentIds: [],
      email: null,
      phone: null,
      note: null,
      updatedAt: 1,
    }

    const l = docToLecturer(fromMongo)
    expect(l.email).toBeUndefined()
    expect(l.phone).toBeUndefined()
    expect(l.note).toBeUndefined()
  })

  it("vân tay khớp nhau giữa bản local (undefined) và bản từ Mongo (null)", () => {
    // Chính phép so mà lecturer-store dùng để quyết định có toast hay không
    const fingerprint = (l: Lecturer) =>
      JSON.stringify({
        id: l.id,
        name: l.name,
        role: l.role,
        staffId: l.staffId,
        departmentId: l.departmentId,
        guestDepartmentIds: l.guestDepartmentIds,
        email: l.email,
        phone: l.phone,
      })

    const local: Lecturer = {
      ...FULL_LECTURER,
      email: undefined,
      phone: undefined,
    }
    const roundTripped = docToLecturer({
      ...lecturerToDoc(local, 1),
      // Đúng như Mongo trả về
      email: null,
      phone: null,
    })

    expect(fingerprint(roundTripped)).toBe(fingerprint(local))
  })
})

describe("department mapper", () => {
  it("giữ nguyên mọi field qua vòng domain → doc → domain", () => {
    const doc = departmentToDoc(FULL_DEPARTMENT, 456)
    expect(docToDepartment(doc)).toEqual(FULL_DEPARTMENT)
  })

  it("ghi đúng khoá của document — thêm field mới phải cập nhật danh sách này", () => {
    const doc = departmentToDoc(FULL_DEPARTMENT, 456)
    expect(Object.keys(doc).sort()).toEqual(
      [
        "_id",
        "assignments",
        "fileName",
        "id",
        "name",
        "routeAliases",
        "sections",
        "updatedAt",
        "uploadedAt",
      ].sort()
    )
  })

  it("giữ nguyên phân công và nhóm lớp, không làm phẳng hay cắt bớt", () => {
    const doc = departmentToDoc(FULL_DEPARTMENT, 1)
    expect(doc.sections).toHaveLength(1)
    expect(doc.sections[0].weeksLabel).toBe("1–7, 9–16")
    expect(doc.assignments["CO1023-L01"]).toEqual({
      teacher: "Lê Trọng Nhân",
    })
  })

  it("updatedAt do người gọi truyền, không lấy đồng hồ hệ thống", () => {
    expect(departmentToDoc(FULL_DEPARTMENT, 999).updatedAt).toBe(999)
    expect(lecturerToDoc(FULL_LECTURER, 999).updatedAt).toBe(999)
  })
})
