/**
 * Quy đổi giá trị ngày/giờ dạng số của Excel.
 *
 * Excel lưu ngày là số ngày kể từ mốc 1899-12-30, và giờ là PHẦN THẬP PHÂN
 * của một ngày (0.5625 = 13:30). Đọc workbook với `cellDates: true` không cứu
 * được cột giờ: ô chỉ có giờ sẽ ra `Date` tại đúng mốc `1899-12-30`, nhìn như
 * dữ liệu hỏng trong khi giờ thật vẫn nằm ở phần thập phân. Vì vậy parser đọc
 * `raw: true` rồi quy đổi tường minh ở đây.
 *
 * Mốc là 1899-12-30 chứ không phải 1900-01-01 vì Excel cố tình giữ lại lỗi
 * "1900 là năm nhuận" của Lotus 1-2-3.
 */
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30)
const MS_PER_DAY = 86_400_000

/** Chặn giá trị vô lý (âm, hoặc quá xa) trước khi dựng Date */
const MAX_SERIAL = 2_958_465 // 9999-12-31

/**
 * Serial ngày của Excel → `yyyy-mm-dd`.
 *
 * Dùng UTC xuyên suốt: nếu quy về giờ địa phương thì máy ở múi giờ âm sẽ lùi
 * ngày đi một hôm — lịch bảo vệ 2026-06-08 hiện thành 2026-06-07.
 *
 * @returns chuỗi rỗng nếu giá trị không dùng được
 */
export function excelSerialToISODate(value: unknown): string {
  if (typeof value === "string") {
    // Một số file lưu thẳng chuỗi ngày
    const s = value.trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
    const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
    if (m) {
      const [, d, mo, y] = m
      return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`
    }
    return ""
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return ""
  // Chỉ lấy phần nguyên: ô vừa ngày vừa giờ thì phần thập phân là giờ
  const days = Math.floor(value)
  if (days <= 0 || days > MAX_SERIAL) return ""
  return new Date(EXCEL_EPOCH_UTC + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10)
}

/**
 * Phần thập phân của Excel → `HH:mm`.
 *
 * Làm tròn tới phút: 13:30 hay được lưu thành 0.5624999999 do sai số nhị phân,
 * để nguyên sẽ ra 13:29.
 *
 * @returns chuỗi rỗng nếu giá trị không dùng được
 */
export function excelFractionToTime(value: unknown): string {
  if (typeof value === "string") {
    const m = value.trim().match(/^(\d{1,2}):(\d{2})/)
    if (!m) return ""
    const h = Number(m[1])
    const mi = Number(m[2])
    if (h > 23 || mi > 59) return ""
    return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return ""

  let frac = value % 1
  if (frac < 0) frac += 1
  let minutes = Math.round(frac * 1440)
  // 23:59:40 làm tròn lên thành 1440 phút = 24:00 → quy về 00:00 hôm sau
  if (minutes >= 1440) minutes -= 1440
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

/** `2026-06-08` → `Thứ 2, 08/06/2026` (thứ theo quy ước tiếng Việt) */
const VI_WEEKDAY = [
  "Chủ nhật",
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
]

export function formatISODateVi(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [y, m, d] = iso.split("-")
  // Dựng ở UTC để khớp với cách excelSerialToISODate sinh ra chuỗi
  const dt = new Date(`${iso}T00:00:00Z`)
  const wd = VI_WEEKDAY[dt.getUTCDay()] ?? ""
  return `${wd}, ${d}/${m}/${y}`
}

/** Chỉ phần ngày ngắn gọn: `2026-06-08` → `08/06` */
export function formatISODateShort(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [, m, d] = iso.split("-")
  return `${d}/${m}`
}

/** Buổi trong ngày, dùng để nhóm hiển thị */
export function sessionOf(time: string): "Sáng" | "Chiều" {
  const h = Number(time.slice(0, 2))
  return Number.isFinite(h) && h < 12 ? "Sáng" : "Chiều"
}
