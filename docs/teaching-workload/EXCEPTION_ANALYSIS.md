# Phân tích ngoại lệ và sai lệch

## Phân loại

Các mục dưới đây được giữ thành ngoại lệ, không dùng để tự hiệu chỉnh công thức. Chưa có đủ bằng chứng để xác định sai do thay đổi quy chế, nhập liệu thủ công, sao chép công thức hay sai lệch ở workbook.

## BTL kỳ 251

Rule lớp đông kỳ 252/261 (`T × max(0,min(N,90)-60)/180`) chỉ khớp 178 trong 299 dòng kỳ 251; 121 dòng lệch hơn 0,02 giờ. Giờ cơ bản và năng suất vẫn khớp toàn bộ. Một số ví dụ:

| Vị trí | Mã/nhóm | N; T | G_LD lưu | G_LD theo rule 252/261 |
|---|---|---:|---:|---:|
| KTMT!61 | CO2103 / CC02 | 69; 15 | 0 | 0,75 |
| KTMT!93 | CO3053 / L01 | 98; 23 | 1,02 | 3,83 |
| KHMT!41 | CO2011 / L04 | 133; 45 | 10,75 | 7,50 |

Không thấy một phép biến đổi đơn giản áp dụng chung cho 121 dòng. Có thể là rule kỳ 251 khác, nhưng hiện chỉ là giả thuyết. Yêu cầu xác nhận quy định/biểu mẫu kỳ 251 hoặc bản tính của phòng đào tạo.

## ĐA lớp đông kỳ 251/252

Kỳ 251 có 6 sai lệch, kỳ 252 có 6 sai lệch; rule thành phần cơ bản và năng suất vẫn khớp. Các trường hợp tập trung ở thành phần lớp đông, còn kỳ 261 khớp 358/358 dòng. Tiêu đề 261 ghi mốc 15/30 theo cách diễn giải không rõ, trong khi dữ liệu 261 ủng hộ đoạn 20–30 cho giờ lớp đông sau giờ cơ bản `T×min(N,20)/60`. Không đủ căn cứ để sửa ngưỡng thành 15 hoặc áp quy tắc 261 ngược về các kỳ trước.

## Tổng giờ bất nhất

| Kỳ | Số dòng lệch tổng thành phần >0,02 | Mẫu hình chủ yếu |
|---|---:|---|
| 251 | 69 | Tổng thấp hơn tổng các block; nhiều dòng lệch bằng đúng cột năng suất (TN 24, BTL 34, ĐA 11) |
| 252 | 17 | Tổng cao hơn tổng block bằng đúng phần năng suất ĐA lần nữa |
| 261 | 7 | Tổng cao hơn tổng block bằng đúng phần năng suất ĐA lần nữa |

Ví dụ kỳ 251: `KTMT!145` CO4041 L10 có giờ ĐA 30 + 15 + 37 nhưng tổng 45 (thiếu 37 giờ năng suất); `CNPM!45` CO3103 CC04 có giờ ĐA 15 + 7,5 + 18 nhưng tổng 22,5 (thiếu 18). Ví dụ kỳ 261: `HTTT và Bảo mật!72` CO4029 CC11 có ĐA cơ bản 30, lớp đông 15, năng suất 14; tổng hiển thị 73, bằng 30+15+14+14. Đây là lỗi/bất thường tổng, không phải bằng chứng công thức thành phần năng suất sai.

## Hướng dẫn / đồ án / luận văn / luận án

Rate theo người học thay đổi theo mã môn, phần công việc, kỳ và có thể số tiết. Tập kỳ 251 có các tỷ lệ quan sát như 1, 4, 9, 15, 9,9, 4,4, 21,88, 13,2, 16,5, 16,26/16,25 và các biến thể gần đó. Kỳ 252 phần nhiều là 4 giờ/SV nhưng có cap tổng 60 giờ ở một số dòng. Kỳ 261 ghi rõ hơn các rate 1, 4, 9, 9,9, 13,2, 16,5. Các dòng ngoại lệ đáng chú ý:

- CO6035 “Đề án tốt nghiệp” kỳ 251 có 9,9 giờ/SV ở T=405 nhưng 4,4 ở T=180.
- CO6013 kỳ 251 có rate 13,2 ở T=540 nhưng 4,4 ở T=180.
- GK5943 có khoảng 21,875 giờ/SV; GK5945 “Đề án dự bị tiến sĩ” có khoảng 16,25, khác rate 13,2 quan sát cho một số luận án tiến sĩ.
- CO7271 kỳ 251 có một dòng 15 giờ/SV, trong khi kỳ 261 có 13,2.
- Với đồ án tốt nghiệp đại học, kỳ 252 có các dòng cap 60 giờ khi N đủ lớn; kiểm tra theo mã môn trước khi gắn cap toàn cục.

Những hệ số này là suy luận từ các giá trị ghi nhận. Cần xác minh quy chế, phân biệt hướng dẫn chính/đồng hướng dẫn, số tín chỉ, phần 1/2, phản biện và hội đồng. Không lấy nhãn tự do làm loại rule duy nhất.

## Thiếu thông tin và khả năng phân chia

- Kỳ 251 không có cột ngôn ngữ/chương trình rõ như các kỳ sau; hệ số LT 1,5 không thể quy nguyên nhân chắc chắn.
- Sĩ số thập phân có thật ở các dòng hướng dẫn, nên không chuẩn hóa thành integer.
- Giảng viên trống trong một số mẫu là dự kiến phân công; cần để trạng thái chưa tính khi input share/assignment chưa có.
- Khóa `mã môn + nhóm` có thể xuất hiện nhiều dòng hoặc nhiều thành phần/giảng viên; không dùng làm khóa duy nhất của record workload.
- Không quan sát N=0 trong mẫu. Không diễn giải thiếu/zero thành cùng một giá trị.

## Việc cần xác minh trước phê duyệt

1. Xin quy chế/hướng dẫn KLGD áp dụng riêng cho 251, 252, 261, nhất là BTL/ĐA và hướng dẫn.
2. Xin bảng mã loại giảng dạy và định nghĩa K, HSLD, HNS.
3. Xác minh các tổng giờ bất nhất: lỗi công thức, điều chỉnh thủ công hay chủ ý không cộng năng suất.
4. Xác minh quy tắc làm tròn và thời điểm áp dụng share/đồng giảng.
5. Lập danh sách mã môn đặc thù và hệ số có người phụ trách xác nhận.
