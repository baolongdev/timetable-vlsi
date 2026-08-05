/**
 * Lịch hội đồng bảo vệ đồ án (ĐATN / ĐACN / ĐAMH).
 *
 * Đây là domain KHÁC với thời khóa biểu giảng dạy, không phải một biến thể:
 * TKB là lưới lặp theo tuần (thứ × tiết), còn hội đồng là sự kiện một lần
 * trên NGÀY LỊCH tuyệt đối cộng một khung giờ bắt đầu. Gộp hai thứ này vào
 * chung kiểu `Schedule` sẽ khiến cả hai đều méo, nên chúng đứng riêng.
 */

/** Vai trò của một người trong hội đồng */
export type CouncilRole =
  "Chủ tịch" | "Thư ký" | "Uỷ viên" | "Phản biện" | "Hướng dẫn"

/** Thứ tự hiển thị — theo thứ bậc trong hội đồng */
export const COUNCIL_ROLES: readonly CouncilRole[] = [
  "Chủ tịch",
  "Thư ký",
  "Uỷ viên",
  "Phản biện",
  "Hướng dẫn",
] as const

/**
 * Các vai BẮT BUỘC có mặt tại buổi bảo vệ.
 *
 * "Hướng dẫn" (GVHD) cố tình đứng ngoài: một giảng viên có thể hướng dẫn
 * nhiều sinh viên bảo vệ ở các hội đồng khác nhau cùng giờ, và việc họ không
 * dự hết là chuyện được chấp nhận. Tính GVHD vào xung đột làm số ca nhảy từ
 * 13 lên 63 trên file thật — 49/76 hội đồng bị gắn cảnh báo, tới mức không
 * ai còn tin bảng cảnh báo nữa.
 */
export const BINDING_COUNCIL_ROLES: readonly CouncilRole[] = [
  "Chủ tịch",
  "Thư ký",
  "Uỷ viên",
  "Phản biện",
] as const

export function isBindingRole(role: CouncilRole): boolean {
  return role !== "Hướng dẫn"
}

/** Loại đồ án, suy ra từ sheet nguồn + tên hội đồng */
export type CouncilKind = "ĐATN" | "ĐACN" | "ĐAMH"

export const COUNCIL_KINDS: readonly CouncilKind[] = [
  "ĐATN",
  "ĐACN",
  "ĐAMH",
] as const

export const COUNCIL_KIND_LABEL: Record<CouncilKind, string> = {
  ĐATN: "Đồ án tốt nghiệp",
  ĐACN: "Đồ án chuyên ngành",
  ĐAMH: "Đồ án môn học",
}

export const COUNCIL_KIND_COLOR: Record<CouncilKind, string> = {
  ĐATN: "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-400",
  ĐACN: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  ĐAMH: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400",
}

/**
 * Một cán bộ trong file lịch, đọc từ chuỗi dạng `"004318 - TS. Nguyễn Quốc Minh"`.
 * `staffId` chính là MSCB — trùng khoá với `Lecturer.staffId`, nên nối được
 * sang roster giảng viên đã có sẵn trong app.
 */
export type CouncilPerson = {
  /** MSCB, 4–6 chữ số */
  staffId: string
  /** Phần sau dấu gạch, giữ nguyên học hàm/học vị: "TS. Nguyễn Quốc Minh" */
  display: string
}

/** Sinh viên, đọc từ `"2252377 - NGUYỄN MINH KHÔI (KHMT - CC)"` */
export type CouncilStudent = {
  studentId: string
  name: string
  /** Phần trong ngoặc: "KHMT - CC" */
  program: string
}

/** Một đề tài được bảo vệ trong hội đồng */
export type CouncilTopic = {
  /** Mã đồ án, vd. "HK252-DATN-180" */
  code: string
  title: string
  supervisors: CouncilPerson[]
  students: CouncilStudent[]
  reviewer?: CouncilPerson
  /** "Tiếng Việt" | "Tiếng Anh" */
  language: string
  note?: string
}

/**
 * Một hội đồng = một buổi bảo vệ tại một phòng, một ngày, một giờ bắt đầu.
 *
 * File Excel liệt kê theo ĐỀ TÀI (mỗi dòng một đề tài) và lặp lại thông tin
 * hội đồng ở mọi dòng; parser gom ngược lại thành cấu trúc này.
 */
export type Council = {
  /** slug ổn định từ tên + ngày + giờ + phòng */
  id: string
  /** Tên HĐ, vd. "Hội đồng 10CC Khoa học Máy tính" */
  name: string
  kind: CouncilKind
  /** "Cơ sở 1" | "Cơ sở 2" */
  campus: string
  room: string
  /** Ngày lịch dạng ISO `yyyy-mm-dd` */
  date: string
  /** Giờ bắt đầu `HH:mm` */
  startTime: string
  /** Ngành / CTĐT của hội đồng */
  major: string
  chair?: CouncilPerson
  secretary?: CouncilPerson
  member?: CouncilPerson
  topics: CouncilTopic[]
}

/** Một đợt bảo vệ đã nhập — tương ứng một file Excel */
export type CouncilBatch = {
  /** slug từ tên file, ổn định giữa các lần nhập lại */
  id: string
  /** Nhãn hiển thị, mặc định lấy từ tên file */
  name: string
  fileName: string
  uploadedAt: number
  councils: Council[]
}

/** Mọi người tham gia một hội đồng, kèm vai trò — dùng cho lịch cá nhân */
export function councilMembers(
  c: Council
): { person: CouncilPerson; role: CouncilRole }[] {
  const out: { person: CouncilPerson; role: CouncilRole }[] = []
  const seen = new Set<string>()

  const add = (p: CouncilPerson | undefined, role: CouncilRole) => {
    if (!p?.staffId) return
    // Một người có thể kiêm hai vai trong cùng hội đồng (vd. vừa Uỷ viên vừa
    // Phản biện) — giữ cả hai, nhưng không lặp cùng một cặp
    const k = `${p.staffId}|${role}`
    if (seen.has(k)) return
    seen.add(k)
    out.push({ person: p, role })
  }

  add(c.chair, "Chủ tịch")
  add(c.secretary, "Thư ký")
  add(c.member, "Uỷ viên")
  for (const t of c.topics) {
    add(t.reviewer, "Phản biện")
    for (const s of t.supervisors) add(s, "Hướng dẫn")
  }
  return out
}
