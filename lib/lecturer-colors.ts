import { initialLecturers } from "@/data/lecturers"
import {
  createPersonColorMap,
  getPersonColor,
  type PersonColor,
} from "@/lib/person-color"
import { teacherKey } from "@/lib/vi-text"

/**
 * Một bảng màu dùng chung cho cả app: một giảng viên có CÙNG màu trên trang
 * Thời khóa biểu và trang Giảng viên.
 *
 * Bảng dựng từ roster khởi tạo. Tên xuất hiện lúc chạy (nhập từ Excel, hoặc
 * giảng viên mới thêm) rơi về màu băm theo tên — vẫn ổn định giữa các lần
 * render, chỉ là không đảm bảo duy nhất tuyệt đối.
 */
const lecturerColorMap = createPersonColorMap(
  initialLecturers.map((l) => l.name)
)

/**
 * Tra theo khoá bỏ dấu: cùng một người viết lệch dấu giữa file Excel và danh
 * sách giảng viên vẫn nhận CÙNG một màu. Fallback cũng dùng khoá để hai cách
 * viết không cho ra hai màu khác nhau.
 */
const byKey = new Map<string, PersonColor>()
for (const [name, color] of lecturerColorMap) {
  byKey.set(teacherKey(name), color)
}

export function getLecturerColor(name: string): PersonColor {
  const key = teacherKey(name)
  return byKey.get(key) ?? getPersonColor(key)
}
