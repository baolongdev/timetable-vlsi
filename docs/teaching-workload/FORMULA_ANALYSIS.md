# Phân tích công thức giờ giảng quy đổi

## Phạm vi và cách đọc kết quả

Đã phân tích ba workbook gốc ở thư mục Downloads, không ghi sửa workbook:

| Kỳ | Tên tệp | Phạm vi dữ liệu dùng đối chiếu |
|---|---|---|
| 251 | `klgd-251125-PDTguilan3_TachBM.xls` | 1.100 dòng thuộc sáu sheet bộ môn: KTMT, KHMT, CNPM, HTM, HTTT, GTI |
| 252 | `klgd-260323_tachBM.xls` | 651 dòng thuộc năm sheet bộ môn: KHMT, KTMT, CNPM, HTMMT, HTTT |
| 261 | `MT_KLGD261_1116.XLS` | 1.166 dòng thuộc tám sheet bộ môn, gồm Kỹ thuật Máy tính |

Các dòng được tính theo đầu vào của từng thành phần (số tiết, sĩ số, hệ số/language nếu có) rồi so với các ô giờ thành phần đã lưu. Các sheet tổng hợp/ẩn có dữ liệu trùng không cộng lại vào mẫu. Giá trị hiển thị trong Excel thường đã làm tròn đến 0,01 giờ. Sai số đến 0,005 vì vậy là sai số biểu diễn, không phải sai quy tắc.

**Giới hạn chứng cứ:** workbook không lưu công thức Excel trong các ô giờ thành phần ở các sheet bộ môn. Do đó các phép tính dưới đây là suy luận thực nghiệm, đối chiếu với văn bản mô tả trong tiêu đề và giá trị đã lưu; không thể khẳng định đây là quy chế chính thức nếu chưa có văn bản quy định được duyệt.

## Cấu trúc workbook và công thức có trong file

- Kỳ 251: 8 sheet, 1 sheet ẩn, 87 vùng gộp ở các sheet liên quan; không có ô công thức Excel.
- Kỳ 252: 9 sheet, gồm sheet tổng hợp `Giaovu_ĐH`, sheet `Giaovu_SĐH`, dữ liệu ẩn `Sheet2` và các sheet bộ môn; không có ô công thức Excel trong workbook.
- Kỳ 261: 12 sheet, trong đó có 8 sheet bộ môn và 3 sheet ẩn (`KLGD2611`, `MT`, `Tổ CM`). Workbook có 1.128 công thức Excel, tất cả nằm trong sheet ẩn `MT`/`Tổ CM` để tra cứu/ghép dữ liệu bộ môn; không có công thức KPI trong các sheet bộ môn hay sheet `KLGD2611`.
- Các tiêu đề nhiều hàng, ô gộp, ghi chú và sheet ẩn được đọc. Không phát hiện hàng/cột bị ẩn trong phạm vi kiểm tra. Có công thức được ghi thành **văn bản** trong tiêu đề kỳ 261; đây không phải công thức tính toán của ô.

Kỳ 261, dòng tiêu đề 2 mô tả: LT `số tiết*(1.0+HSLD_LT+HNS)`; BT `(số tiết/2)*(1.0+HSLD_LT)`; TN `(số tiết/2)*(1.0+HSLD_TN)`. BTL mô tả hệ số theo sĩ số 60 và lớp đông; ĐA mô tả mốc 15/30 cùng hệ số lớp đông. Những dòng chữ này là chứng cứ trực tiếp về cách đặt tên thành phần, nhưng cách viết tắt/ngưỡng trong phần ĐA không hoàn toàn ăn khớp với số liệu; xem [EXCEPTION_ANALYSIS.md](EXCEPTION_ANALYSIS.md).

## Kết quả theo loại giảng dạy

### Lý thuyết (LT)

`T` trong mỗi công thức lấy từ cột **Số tiết** của chính block tương ứng, trên đúng dòng giảng viên (bảng cột chi tiết tại [DATA_DICTIONARY.md](DATA_DICTIONARY.md)). Ví dụ kỳ 261: LT=P, BT=U, TN=Z, BTL=AE, ĐA=AJ; cột tổng số tiết BD không phải T cho từng rule. Quy tắc thành phần lớp đông khớp cả ba kỳ:

```text
G_LD = T × max(0, min(N, 120) - 40) / 160
G_NS = T × max(0, N - 120) / 120
G_CB = T × K
```

Tỷ lệ khớp giữa dự đoán chưa làm tròn và ô Excel (tính đúng sai số lưu trữ làm tròn) là 255/255, 212/212, 314/314 cho G_LD trong kỳ 251/252/261; G_NS lần lượt cũng khớp 255/255, 212/212, 314/314. G_NS chính xác theo dữ liệu lưu trong các mẫu này. Với G_LD, MAE từng kỳ 0,00142; 0,00175; 0,00142 giờ, sai số lớn nhất 0,005 giờ.

K quan sát được bằng 1 hoặc 1,5. Kỳ 252/261 cho thấy hệ số 1,5 thường đi cùng ngôn ngữ TA hoặc chương trình SĐH; có cả các lớp tiếng Việt thuộc SĐH hệ số 1,5. Kỳ 251 không có trường ngôn ngữ/chương trình tương đương để xác nhận. Vì thế **không dùng mã nhóm CC để suy hệ số**. Cần xác nhận bảng hệ số chính thức theo kỳ, chương trình và ngôn ngữ. Mức tin cậy cho công thức LĐ/NS: cao trong các kỳ đã quan sát; cho cách chọn K: trung bình.

Ví dụ kiểm tra độc lập với dữ liệu theo giả thuyết: T=30, N=74, K=1,5 → G_CB=45; G_LD=6,375; G_NS=0; tổng chưa làm tròn 51,375 giờ, hiển thị 51,38.

### Bài tập (BT)

```text
G_CB = T / 2
G_LD = T × max(0, min(N, 120) - 40) / 320
G_NS = T × max(0, N - 120) / 240
```

Số dòng BT lần lượt 10, 13, 18. Tất cả ba thành phần đều khớp trong dung sai 0,01 giờ ở cả ba kỳ; sai số lớn nhất 0,004375 giờ. Dữ liệu kỳ 251 ít nên độ bao phủ quy mô lớp hạn chế. Mức tin cậy: cao cho các mẫu đã thấy, trung bình khi ngoại suy.

### Thí nghiệm (TN)

```text
G_CB = T / 2
G_LD = T × max(0, min(N, 40) - 15) / 100
G_NS = T × max(0, N - 40) / 1200
```

Số dòng lần lượt 225, 160, 221. Cả ba thành phần khớp trong dung sai 0,01 giờ trên toàn bộ mẫu; MAE tối đa 0,00045 giờ và sai số lớn nhất 0,005 giờ. Chưa có bằng chứng đủ để gộp các loại phòng thực hành/thí nghiệm đặc thù hay TNMT vào cùng rule; cần xác định loại từ dữ liệu nghiệp vụ thay vì tên nhóm.

### Bài tập lớn (BTL)

```text
G_CB = T × min(N, 60) / 180
G_LD = T × max(0, min(N, 90) - 60) / 180
G_NS = T × max(0, N - 90) / 180
```

G_CB khớp trong dung sai 0,01 giờ ở 299/299, 216/216 và 348/348 dòng. G_LD và G_NS khớp trong dung sai 0,01 giờ ở toàn bộ mẫu kỳ 252 và 261. Riêng kỳ 251, G_LD chỉ khớp 178/299; 121 dòng lệch trên 0,02 giờ, MAE=0,9134, RMSE=1,9372 và lỗi lớn nhất=9,25 giờ. G_NS vẫn khớp 299/299. Đây là khác biệt theo kỳ hoặc cách ghi cột cần điều tra, không được áp ngược rule kỳ 261 cho kỳ 251. Mức tin cậy: cao cho kỳ 252/261; thấp cho G_LD kỳ 251.

### Đồ án môn học (ĐA)

```text
G_CB = T × min(N, 20) / 60
G_LD = T × max(0, min(N, 30) - 20) / 60
G_NS = T × max(0, N - 30) / 90
```

G_CB và G_NS khớp trong dung sai 0,01 giờ ở cả ba kỳ (315, 146, 358 dòng). G_LD khớp 309/315 kỳ 251 (MAE 0,0305, RMSE 0,2662, max 3); 140/146 kỳ 252 (MAE 0,0390, RMSE 0,2092, max 1,5); và 358/358 kỳ 261. Mẫu kỳ 261 ủng hộ mốc 20/30, trong khi các kỳ trước có ngoại lệ; phần tiêu đề 261 lại ghi mốc 15 và 30 nên chưa thể xác nhận mốc cơ bản chỉ từ tiêu đề. Mức tin cậy: cao cho thực nghiệm kỳ 261; trung bình/thấp khi áp sang kỳ khác.

### Hướng dẫn tốt nghiệp, luận văn và luận án

Trong workbook, phần lớn các dòng này nằm trong block giờ hướng dẫn tốt nghiệp, có số tiết, sĩ số có thể thập phân và tổng giờ cơ bản. Dữ liệu kỳ 261 cho các tỷ lệ theo người học: đề cương luận văn tốt nghiệp 1 giờ/SV; đồ án tốt nghiệp đại học 4 giờ/SV; đồ án sau đại học 9,9 giờ/SV; luận văn thạc sĩ nghiên cứu 16,5 giờ/SV; luận án tiến sĩ chuẩn bị 13,2 giờ/SV; một số phần luận án 16,5 giờ/SV. Đồ án tốt nghiệp đại học kỳ 252 thể hiện giới hạn tổng 60 giờ ở một số lớp đông (phù hợp `min(4×N,60)`), nhưng kỳ 261 không thấy trường hợp chạm ngưỡng.

Các hệ số không được áp dụng theo tên chung một cách tự động: kỳ 251 có các rate khác nhau theo mã học phần/phần và số tiết (ví dụ CO6035, CO6013, GK5943, GK5945; CO7271 có 15 giờ/SV ở một dòng kỳ 251 so với 13,2 kỳ 261). Cần rule riêng theo mã/nội dung, học kỳ, loại hướng dẫn, vai trò và tỷ lệ phân chia. Xem bảng ngoại lệ chi tiết trong [EXCEPTION_ANALYSIS.md](EXCEPTION_ANALYSIS.md).

## Quy tắc làm tròn và tổng

Các ô thành phần được so sánh riêng với giá trị Excel làm tròn 2 chữ số. Sai số tính lại tối đa khoảng 0,005 giờ hầu hết là làm tròn thông thường. Tuy nhiên tổng giờ không phải lúc nào cũng là tổng các cột đang hiển thị: kỳ 251 có dòng bỏ phần năng suất; kỳ 252 và 261 có dòng cộng trùng năng suất ĐA. Không dùng cột tổng như nhãn chuẩn mà chưa phân loại bất nhất. “Tổng số tiết” trên dòng cũng là trường tổng hợp; tính từng thành phần bằng cột “Số tiết” trong block đó, tránh dùng tổng số tiết để nhân một rule duy nhất.

## Kết luận nghiên cứu

Các rule LT/BT/TN có chứng cứ hồi cứu mạnh trong cả ba kỳ. BTL và ĐA cần version theo kỳ; BTL kỳ 251 có biến thể/chất lượng dữ liệu đáng kể. Các rule hướng dẫn cần phân loại theo học phần và vai trò. Tài liệu này là kết quả phân tích dữ liệu lịch sử, không thay thế quy chế/biểu mẫu chính thức.
