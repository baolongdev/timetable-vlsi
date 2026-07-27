/**
 * Chuẩn hoá văn bản tiếng Việt để SO SÁNH (không dùng để hiển thị).
 *
 * Cần thiết vì phân công giảng viên tham chiếu người bằng CHÍNH TÊN hiển
 * thị: nguồn dữ liệu là file Excel mà ở đó định danh duy nhất của giảng viên
 * là một chuỗi tự do. Khi cùng một người xuất hiện dưới hai cách viết
 * ("Le Trong Nhan" trong file, "Lê Trọng Nhân" trong danh sách), app coi đó
 * là hai người: mất badge MSCB, rơi vào nhóm "Khác", đổi màu avatar, và —
 * nghiêm trọng nhất — bộ dò trùng lịch KHÔNG còn phát hiện người đó bị xếp
 * hai lớp cùng giờ. Đúng việc mà app tồn tại để làm, thất bại trong im lặng.
 */

/**
 * Bỏ dấu, hạ chữ thường, gộp khoảng trắng.
 * "  Lê  Trọng Nhân " → "le trong nhan"
 */
export function normalizeVi(value: string): string {
  return (
    value
      .normalize("NFD")
      // Tách dấu ra khỏi nguyên âm rồi bỏ toàn bộ dấu thanh / dấu phụ
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/đ/g, "d")
      .replace(/\s+/g, " ")
      .trim()
  )
}

/**
 * Khoá so sánh tên giảng viên. Dùng ở MỌI nơi join theo tên người:
 * tra MSCB / vai trò, gom nhóm theo vai trò, bảng màu, và dò trùng lịch.
 */
export function teacherKey(name: string): string {
  return normalizeVi(name)
}

/** Slug dùng cho id/URL: như `normalizeVi` nhưng thay ký tự lạ bằng gạch */
export function slugifyVi(value: string, fallback = "khoa"): string {
  return (
    normalizeVi(value)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || fallback
  )
}
