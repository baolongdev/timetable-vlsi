import { describe, expect, it } from "vitest"

import {
  excelFractionToTime,
  excelSerialToISODate,
  formatISODateShort,
  formatISODateVi,
  sessionOf,
} from "@/lib/excel-date"

/**
 * Các giá trị mốc dưới đây lấy TRỰC TIẾP từ file lịch hội đồng thật
 * (`252_Lịch HĐ ĐATN-ĐACN-ĐAMHKTMT_ThongbaoGV`): serial 46181 và phân số
 * 0.5625, mà giao diện Excel hiển thị là 08/06/2026 và 13:30.
 */
describe("excelSerialToISODate", () => {
  it("quy đổi đúng serial lấy từ file thật", () => {
    expect(excelSerialToISODate(46181)).toBe("2026-06-08")
  })

  it("bỏ phần thập phân khi ô chứa cả ngày lẫn giờ", () => {
    expect(excelSerialToISODate(46181.5625)).toBe("2026-06-08")
  })

  it("dùng mốc 1899-12-30 giống thư viện xlsx", () => {
    // Mốc chuẩn 1899-12-30 khiến serial 1 ra 1899-12-31 chứ không phải
    // 1900-01-01 như Excel hiển thị. Sai lệch này chỉ tồn tại với serial < 61,
    // hệ quả của việc Excel cố tình giữ "1900 là năm nhuận"; mọi ngày có thật
    // trong dữ liệu đều nằm rất xa vùng đó nên không ảnh hưởng.
    expect(excelSerialToISODate(1)).toBe("1899-12-31")
  })

  /**
   * Chốt lại lý do phải tự quy đổi thay vì đọc workbook bằng `cellDates: true`.
   *
   * `cellDates` dựng `Date` theo GIỜ ĐỊA PHƯƠNG. Ở Việt Nam (UTC+7), nửa đêm
   * 08/06 giờ địa phương là 17:00 ngày 07/06 theo UTC, nên bất kỳ chỗ nào lấy
   * `.toISOString()` cũng lùi mất một ngày — toàn bộ lịch bảo vệ sẽ hiện sớm
   * một hôm. Ở đây mọi phép tính đều thuần UTC nên kết quả không phụ thuộc
   * máy chạy.
   */
  it("không phụ thuộc múi giờ của máy chạy", () => {
    // 46181 là ngày 08/06/2026 trên giao diện Excel, phải luôn ra đúng vậy
    expect(excelSerialToISODate(46181)).toBe("2026-06-08")
    const viaLocalDate = new Date(1899, 11, 30)
    viaLocalDate.setDate(viaLocalDate.getDate() + 46181)
    // Cách sai: cùng một serial nhưng đi qua Date địa phương rồi toISOString.
    // Chỉ lệch ngày khi máy ở múi giờ phía đông UTC (vd. VN, UTC+7); trên máy
    // UTC như GitHub Actions hai cách trùng nhau nên không so được.
    if (viaLocalDate.getTimezoneOffset() < 0) {
      expect(viaLocalDate.toISOString().slice(0, 10)).not.toBe(
        excelSerialToISODate(46181)
      )
    }
  })

  it("nhận cả chuỗi ngày sẵn có", () => {
    expect(excelSerialToISODate("2026-06-08")).toBe("2026-06-08")
    expect(excelSerialToISODate("8/6/2026")).toBe("2026-06-08")
    expect(excelSerialToISODate("08-06-2026")).toBe("2026-06-08")
  })

  it("trả rỗng cho giá trị không dùng được, không ném lỗi", () => {
    for (const v of ["", "  ", 0, -5, NaN, Infinity, null, undefined, {}, []]) {
      expect(excelSerialToISODate(v)).toBe("")
    }
  })
})

describe("excelFractionToTime", () => {
  it("quy đổi đúng phân số lấy từ file thật", () => {
    expect(excelFractionToTime(0.5625)).toBe("13:30")
  })

  it("đúng cả 4 khung giờ có trong file", () => {
    expect(excelFractionToTime(8 / 24)).toBe("08:00")
    expect(excelFractionToTime(8.5 / 24)).toBe("08:30")
    expect(excelFractionToTime(13.5 / 24)).toBe("13:30")
    expect(excelFractionToTime(14 / 24)).toBe("14:00")
  })

  /**
   * Đây là lý do phải làm tròn tới phút thay vì cắt bỏ: 13:30 hay được lưu
   * thiếu một chút do sai số nhị phân, `Math.floor` sẽ cho ra 13:29.
   */
  it("làm tròn tới phút, không bị lệch bởi sai số nhị phân", () => {
    expect(excelFractionToTime(0.5624999999)).toBe("13:30")
    expect(excelFractionToTime(0.5625000001)).toBe("13:30")
  })

  it("bỏ phần nguyên khi ô chứa cả ngày lẫn giờ", () => {
    expect(excelFractionToTime(46181.5625)).toBe("13:30")
  })

  it("nửa đêm và sát nửa đêm không tràn sang 24:00", () => {
    expect(excelFractionToTime(0)).toBe("00:00")
    expect(excelFractionToTime(0.99999999)).toBe("00:00")
  })

  it("nhận cả chuỗi giờ sẵn có", () => {
    expect(excelFractionToTime("13:30")).toBe("13:30")
    expect(excelFractionToTime("8:00")).toBe("08:00")
    expect(excelFractionToTime("13:30:00")).toBe("13:30")
  })

  it("trả rỗng cho giá trị không dùng được", () => {
    for (const v of ["", "abc", "99:99", NaN, null, undefined, {}]) {
      expect(excelFractionToTime(v)).toBe("")
    }
  })
})

describe("định dạng hiển thị", () => {
  it("ghi đúng thứ theo quy ước tiếng Việt", () => {
    // 2026-06-08 là thứ Hai
    expect(formatISODateVi("2026-06-08")).toBe("Thứ 2, 08/06/2026")
    // 2026-06-13 là thứ Bảy, 06-14 là Chủ nhật
    expect(formatISODateVi("2026-06-13")).toBe("Thứ 7, 13/06/2026")
    expect(formatISODateVi("2026-06-14")).toBe("Chủ nhật, 14/06/2026")
  })

  it("giữ nguyên đầu vào không phải ngày ISO", () => {
    expect(formatISODateVi("")).toBe("")
    expect(formatISODateVi("khong-phai-ngay")).toBe("khong-phai-ngay")
    expect(formatISODateShort("x")).toBe("x")
  })

  it("dạng ngắn dùng cho tiêu đề cột", () => {
    expect(formatISODateShort("2026-06-08")).toBe("08/06")
  })

  it("phân buổi theo giờ bắt đầu", () => {
    expect(sessionOf("08:00")).toBe("Sáng")
    expect(sessionOf("11:59")).toBe("Sáng")
    expect(sessionOf("12:00")).toBe("Chiều")
    expect(sessionOf("13:30")).toBe("Chiều")
  })
})
