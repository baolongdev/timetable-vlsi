/**
 * Ánh xạ giữa kiểu domain và document MongoDB.
 *
 * Tách khỏi `lib/mongo.ts` có chủ đích: file kia `import "server-only"` và giữ
 * kết nối driver, nên không nạp được trong test. Phần ánh xạ lại chính là chỗ
 * PHẢI sửa mỗi khi thêm một field vào entity — tức là chỗ đáng được test nhất.
 * Ở đây toàn hàm thuần, không chạm driver, không chạm biến môi trường.
 *
 * Mọi mapper đều khai báo trả về `Exact<...>`: bỏ sót một field, kể cả field
 * optional, là LỖI BIÊN DỊCH chứ không phải mất dữ liệu âm thầm lúc chạy.
 */
import type { Council, CouncilBatch } from "@/types/council"
import type { Department } from "@/types/department"
import type { Exact } from "@/types/exact"
import type { Assignment, ImportedSection } from "@/types/import"
import type { Lecturer } from "@/types/lecturer"

export type DepartmentDoc = {
  _id: string
  id: string
  routeAliases?: string[]
  name: string
  fileName: string
  uploadedAt: number
  sections: ImportedSection[]
  assignments: Record<string, Assignment>
  updatedAt: number
}

export type LecturerDoc = Lecturer & {
  _id: string
  updatedAt: number
}

/**
 * Dạng document ĐỌC LÊN từ Mongo.
 *
 * Driver mặc định (`ignoreUndefined: false`) chuyển `undefined` thành `null`
 * khi ghi, nên một field domain khai `email?: string` quay về dưới dạng
 * `null` chứ không phải `undefined`. Kiểu này nói thẳng điều đó ra thay vì để
 * `LecturerDoc` nói dối, và buộc mapper phải xử lý.
 *
 * Không phải chuyện thẩm mỹ: vân tay của store dùng `JSON.stringify`, mà
 * `{email: undefined}` cho ra `{}` còn `{email: null}` cho ra `{"email":null}`.
 * Hai chuỗi khác nhau ⇒ store tưởng máy khác vừa sửa dữ liệu ⇒ bắn toast
 * «Có cập nhật mới» dù chẳng ai đụng vào.
 */
export type StoredLecturerDoc = {
  [K in keyof LecturerDoc]: undefined extends LecturerDoc[K]
    ? LecturerDoc[K] | null
    : LecturerDoc[K]
}

export type SyncMetaDoc = {
  _id: "global"
  departmentsAt: number
  lecturersAt: number
  /** Có thể vắng ở DB tạo trước khi có lịch hội đồng */
  councilsAt?: number
}

/** Một đợt bảo vệ đã nhập = một file Excel */
export type CouncilBatchDoc = {
  _id: string
  id: string
  name: string
  fileName: string
  uploadedAt: number
  councils: Council[]
  updatedAt: number
}

export function councilBatchToDoc(
  batch: CouncilBatch,
  updatedAt = Date.now()
): Exact<CouncilBatchDoc> {
  return {
    _id: batch.id,
    id: batch.id,
    name: batch.name,
    fileName: batch.fileName,
    uploadedAt: batch.uploadedAt,
    councils: batch.councils,
    updatedAt,
  }
}

export function docToCouncilBatch(doc: CouncilBatchDoc): Exact<CouncilBatch> {
  return {
    id: doc.id,
    name: doc.name,
    fileName: doc.fileName,
    uploadedAt: doc.uploadedAt,
    // Doc cũ có thể thiếu mảng — đọc phòng thủ
    councils: doc.councils ?? [],
  }
}

/**
 * Presence — 1 doc / thiết bị (deviceId).
 * networkKey = hash IP (server gán) để biết cùng mạng, không gộp người.
 */
export type PresenceDoc = {
  /** = deviceId */
  _id: string
  deviceId: string
  /** hash IP — không tin client */
  networkKey: string
  displayName: string
  anonymous: boolean
  path?: string
  lastSeen: number
  /** Chỉ phục vụ TTL index — Mongo tự xóa doc khi qua mốc này */
  expiresAt: Date
}

export function departmentToDoc(
  dept: Department,
  updatedAt = Date.now()
): Exact<DepartmentDoc> {
  return {
    _id: dept.id,
    id: dept.id,
    routeAliases: dept.routeAliases ?? [],
    name: dept.name,
    fileName: dept.fileName,
    uploadedAt: dept.uploadedAt,
    sections: dept.sections,
    assignments: dept.assignments,
    updatedAt,
  }
}

export function docToDepartment(doc: DepartmentDoc): Exact<Department> {
  return {
    id: doc.id,
    routeAliases: doc.routeAliases ?? [],
    name: doc.name,
    fileName: doc.fileName,
    uploadedAt: doc.uploadedAt,
    // Doc cũ có thể thiếu hai mảng này — đọc phòng thủ
    sections: doc.sections ?? [],
    assignments: doc.assignments ?? {},
  }
}

export function lecturerToDoc(
  l: Lecturer,
  updatedAt = Date.now()
): Exact<LecturerDoc> {
  return {
    _id: l.id,
    id: l.id,
    staffId: l.staffId,
    name: l.name,
    role: l.role,
    departmentId: l.departmentId,
    guestDepartmentIds: l.guestDepartmentIds ?? [],
    email: l.email,
    phone: l.phone,
    note: l.note,
    updatedAt,
  }
}

export function docToLecturer(doc: StoredLecturerDoc): Exact<Lecturer> {
  return {
    id: doc.id,
    staffId: doc.staffId ?? "",
    name: doc.name,
    role: doc.role,
    departmentId: doc.departmentId ?? "",
    guestDepartmentIds: doc.guestDepartmentIds ?? [],
    // `?? undefined` chứ không để nguyên: quy `null` của Mongo về đúng dạng
    // domain, nếu không vân tay local và server sẽ lệch nhau vĩnh viễn
    email: doc.email ?? undefined,
    phone: doc.phone ?? undefined,
    note: doc.note ?? undefined,
  }
}
