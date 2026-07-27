/**
 * Chẩn đoán quá trình nhập file.
 *
 * Parser trước đây bỏ dòng sai bằng `continue` trần: người dùng thấy badge
 * xanh "N nhóm" mà không biết có bao nhiêu dòng đã bị loại và vì sao. Nếu
 * file thay đổi cấu trúc thì im lặng là kiểu thất bại tệ nhất.
 */
export type ImportIssueCode =
  /** Thiếu một trong các trường bắt buộc (mã môn, nhóm…) */
  | "missing-required"
  /** Cột «Thứ» không nằm trong 2–8 */
  | "bad-day"
  /** Pattern tiết rỗng hoặc toàn dấu gạch */
  | "bad-period-pattern"
  /** Ô ngày không quy đổi được sang ngày lịch (lịch hội đồng) */
  | "bad-date"
  /** Ô giờ bắt đầu không quy đổi được (lịch hội đồng) */
  | "bad-time"

export type ImportIssue = {
  /** Số dòng trong sheet, đánh số từ 1 như Excel hiển thị */
  row: number
  code: ImportIssueCode
  /** Tên cột liên quan, nếu xác định được */
  column?: string
  /** Giá trị thô đã đọc — để người dùng đối chiếu trong file */
  raw?: string
}

export type SheetStatus =
  /** Đọc được và không có dòng nào bị bỏ */
  | "ok"
  /** Đọc được nhưng có dòng bị bỏ */
  | "partial"
  /** Không tìm được đủ cột bắt buộc — không đọc được sheet này */
  | "header-mismatch"

/** Nhãn tiếng Việt cho từng loại lỗi, dùng chung giữa dialog và log */
export const IMPORT_ISSUE_LABEL: Record<ImportIssueCode, string> = {
  "missing-required": "thiếu dữ liệu bắt buộc",
  "bad-day": "cột «Thứ» không thuộc 2–8",
  "bad-period-pattern": "không đọc được tiết",
  "bad-date": "không đọc được ngày",
  "bad-time": "không đọc được giờ bắt đầu",
}
