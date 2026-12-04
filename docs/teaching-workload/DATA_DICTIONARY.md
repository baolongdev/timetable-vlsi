# Từ điển dữ liệu KLGD

## Nguồn

| Học kỳ | Workbook | Sheet dùng | Header/data bắt đầu |
|---|---|---|---|
| 251 | `klgd-251125-PDTguilan3_TachBM.xls` | KTMT, KHMT, CNPM, HTM, HTTT, GTI | header nhiều hàng; dữ liệu từ hàng 4 |
| 252 | `klgd-260323_tachBM.xls` | KHMT, KTMT, CNPM, HTMMT, HTTT | header nhiều hàng; dữ liệu từ hàng 4 |
| 261 | `MT_KLGD261_1116.XLS` | Trí tuệ nhân tạo, Nền tảng Khoa học Máy tính, Kỹ thuật Máy tính, HT và Mạng Máy tính, HTTT và Bảo mật, CNPM, Khoa quản lý, UTS | header nhiều hàng; dữ liệu từ hàng 5 |

Sheet ẩn/tổng hợp được kiểm tra để hiểu workbook nhưng không nhập mẫu kiểm chứng lần hai. Kỳ 251 có `KLGD-ĐH&SĐH`; kỳ 252 có `Giaovu_SĐH`, `Giaovu_ĐH`, `Sheet2`; kỳ 261 có `KLGD2611`, `MT`, `Tổ CM`. Sheet ẩn 261 chứa công thức tra cứu tên bộ môn/tổ chuyên môn, không tính KPI.

## Trường đầu vào / định danh

Tên header chính xác thay đổi đôi chút theo kỳ; xác định theo vị trí cột đã đọc, không dựa trên một hàng phẳng do header gộp nhiều cấp.

| Ý nghĩa | 251 | 252 | 261 | Ghi chú |
|---|---:|---:|---:|---|
| Mã học phần | D | D | E | Ký hiệu Excel, 1-based |
| Nhóm | F | F | G | Không duy nhất khi có nhiều giảng viên/thành phần |
| Sĩ số | G | G | H | Giữ dạng thập phân với hướng dẫn/đồng hướng dẫn |
| Giảng viên/cán bộ | H | H | I | Có thể trống; mỗi dòng là phần công việc ghi nhận |
| Ngôn ngữ | không có trường tin cậy tương đương | cột BK (63) | cột BM (65) | Kỳ 251 không thể phân tích K theo ngôn ngữ |
| Chương trình | không có trường tin cậy tương đương | cột BJ (62) | cột BL (64) | Mã chương trình cần chuẩn hóa |

`T` trong các công thức là số tiết của **thành phần tương ứng**, không phải tổng tiết thời khóa biểu hay số buổi. `N` là sĩ số/số người hướng dẫn được phân vào dòng. Với chia khối lượng, phải hiểu số tiết trong dòng là phần đã phân công hay tổng thành phần trước khi áp dụng share; dữ liệu lịch sử không đủ để kết luận cho mọi trường hợp.

## Block thành phần và cột kết quả

Cột dưới đây là vị trí Excel 1-based. Mỗi block có cột số tiết và các cột giờ thành phần; tên hàng 2/3 mô tả khác nhau theo kỳ.

| Block | 251 | 252 | 261 |
|---|---|---|---|
| LT | R:S:T:U | O:P:Q:R | P:Q:R:S |
| BT | W:X:Y:Z | T:U:V:W | U:V:W:X |
| TN | AB:AC:AD:AE | Y:Z:AA:AB | Z:AA:AB:AC |
| BTL | AG:AH:AI:AJ | AD:AE:AF:AG | AE:AF:AG:AH |
| ĐA | AL:AM:AN:AO | AI:AJ:AK:AL | AJ:AK:AL:AM |
| Hướng dẫn TN/đồ án tốt nghiệp | AQ:AR:AS:AT (phần giờ tùy header) | AN:AO:AP:AQ | AO:AP:AQ:AR |
| Thạc sĩ | AU:AV:AW | AR:AS:AT | AS:AT:AU |
| Tiến sĩ | AY:AZ:BA | AV:AW:AX | AW:AX:AY |
| Hội đồng | BC:BD | AZ:BA | BA:BB |
| Khác | BF:BG | BC:BD | BD:BE |
| Tổng giờ | BH | BE | BF |

Lưu ý: các block cuối kỳ 251/252/261 không hoàn toàn cùng số cột con; xem header gốc từng workbook trước khi viết importer. Bảng trên biểu diễn vùng bắt đầu theo thứ tự tiết, giờ cơ bản, giờ lớp đông, giờ năng suất nếu có; block hướng dẫn/các loại riêng có cấu trúc khác và phải dùng nhãn cột tại workbook, không gán máy móc tên HSLD/HNS.

## Bảng số tiết được tính vào từng thành phần

Trong các sheet bộ môn, **số tiết tính cho một rule thông thường là giá trị ở cột “Số tiết” của đúng block thành phần trên cùng dòng giảng viên**. Không lấy số tiết của block khác, số tiết theo lịch tuần, số lần học, hoặc tổng số tiết cả dòng để thế vào `T`.

| Thành phần | Cột “Số tiết” 251 | 252 | 261 | Cách dùng |
|---|---:|---:|---:|---|
| Lý thuyết (LT) | R | O | P | Dùng T trong rule LT nếu ô có giá trị và rule LT áp dụng |
| Bài tập/thảo luận (BT) | W | T | U | Dùng T trong rule BT |
| Thí nghiệm (TN) | AB | Y | Z | Dùng T trong rule TN |
| Bài tập lớn/tiểu luận (BTL) | AG | AD | AE | Dùng T trong rule BTL |
| Đồ án môn học (ĐA) | AL | AI | AJ | Dùng T trong rule ĐA |
| Hướng dẫn tốt nghiệp | AQ | AN | AO | Không dùng tự động LT/BTL; áp rule theo loại hướng dẫn và mã môn |
| Thạc sĩ | AU | AR | AS | Cùng block có số học viên/HV; rule thường dựa HV, tín chỉ và vai trò, không áp T như tiết lớp |
| Tiến sĩ | AY | AV | AW | Cùng block có số NCS; rule theo học phần/phần luận án và hệ số |
| Hội đồng | không có T riêng | không có T riêng | không có T riêng | Dùng số HV/NCS và hệ số chức danh; không tính như tiết dạy |
| Tổng số tiết trên dòng | BF | BC | BD | Cột tổng hợp của workbook; không dùng làm T của một thành phần |

Các vị trí trên đã đối chiếu với tiêu đề hàng 3 của KTMT kỳ 251/252 và Kỹ thuật Máy tính kỳ 261. Tên block ở hàng 2 là mô tả nhóm hoạt động; từng cột cụ thể ở hàng 3 mới cho biết giá trị tiết đầu vào.

### Quy tắc xác định số tiết ở cấp giảng viên

1. Nếu mỗi giảng viên có dòng riêng, đọc số tiết thành phần đúng dòng đó. Đây là khối lượng tiết được báo cáo cho dòng/giảng viên; không tự chia thêm theo số người hoặc tỷ lệ nếu chưa rõ nó đã được chia chưa.
2. Nếu một lớp có nhiều thành phần, tính từng block có số tiết riêng rồi cộng KPI thành phần. Ví dụ LT=30 và BTL=15 thì dùng T=30 cho rule LT, T=15 cho rule BTL; không cộng thành 45 rồi áp một rule.
3. Nếu một thành phần có nhiều giảng viên, cần xác định số tiết ở từng dòng là tổng tiết cùng lặp lại hay phần đã chia. Workbook lịch sử có nhiều dòng/giảng viên nhưng không đủ căn cứ để khái quát một quy ước chung; trường hợp chưa xác định phải yêu cầu nhập rõ `component_periods_total` và `assigned_periods`/share.
4. Không chuyển số tiết học thuật sang số giờ đồng hồ bằng cách nhân thời lượng tiết. Công thức trong workbook dùng đơn vị “số tiết” theo cột KLGD; quy đổi sang giờ KPI do rule thực hiện.
5. Với hướng dẫn, thạc sĩ, tiến sĩ và hội đồng, cột số tiết chỉ là một dữ kiện khi công thức loại đó yêu cầu. Không suy rằng một tiết bằng một giờ KPI hoặc mọi rule hướng dẫn đều dùng T trực tiếp.

Ví dụ thấy trong sheet Kỹ thuật Máy tính kỳ 261: dòng 6, mã CO1023 nhóm CC03, cột P (LT Số tiết)=30, Q (Giờ cơ bản)=45, R (Giờ lớp đông)=6,38, BF (Tổng giờ)=51,38. Cột “Tổng số tiết” BD không thay cho P trong phép tính LT. Dòng 12, CO1024 A01, Z (TN Số tiết)=30 trong khi block LT và các block khác bằng 0; phép tính TN lấy 30 từ Z.

## Quy ước chuẩn hóa đề xuất

- `semester_id`: chuỗi `251`, `252`, `261`, không ép thành số.
- `course_code`, `group_code`, `department_sheet`, `lecturer_id`: chuỗi giữ nguyên mã/leading zero.
- `component_type`: enum LT, BT, TN, BTL, DA, GRAD_SUPERVISION, MASTER, PHD, COUNCIL, OTHER; cần cho phép loại đặc thù và mã học phần.
- `periods_assigned`: số tiết thành phần gán cho giảng viên; khác `component_periods_total` nếu khối lượng được chia.
- `student_count`: số thực không âm; cho phép thập phân với hướng dẫn đồng hướng dẫn.
- `program_type`, `teaching_language`: enum chuẩn hóa có giữ `unknown`; không suy từ nhóm lớp.
- `component_hours.basic`, `.large_class`, `.productivity`, `total_reported`: số giờ như lưu trong bảng, giữ precision nguồn và cột provenance.
- `rule_version`, `calculation_status`, `source_file`, `source_sheet`, `source_row`: lưu để giải thích/truy nguyên.

## Chất lượng dữ liệu quan sát

| Kỳ | Dòng | Thiếu sĩ số | Sĩ số 0 | Sĩ số thập phân | Ghi chú |
|---|---:|---:|---:|---:|---|
| 251 | 1.100 | 0 | 0 | 129 | Có 5 dòng giảm trừ và 5 dòng đề xuất bộ môn |
| 252 | 651 | 0 | 0 | 0 | Có 4 dòng giảm trừ |
| 261 | 1.166 | 0 | 0 | 109 | Có 5 dòng giảm trừ |

Không có giá trị sĩ số thiếu/0 trong tập dòng phân tích; điều này không chứng minh dữ liệu đầu vào cho lớp tương lai luôn đầy đủ. Không thay dữ liệu chưa biết bằng 0. Các cột ghi chú/giảm trừ và kết quả tổng hợp cần được bảo toàn trong nguồn để kiểm tra điều chỉnh thủ công.
