# Báo cáo kiểm chứng dữ liệu lịch sử

## Tóm tắt

Đã đối chiếu các thành phần giờ với các công thức ứng viên trên 2.917 dòng thuộc sheet bộ môn của ba workbook (251: 1.100; 252: 651; 261: 1.166). Mỗi loại thành phần chỉ tính metric trên dòng có thành phần đó. Kỳ 251/252 dùng để kiểm tra quy luật theo thời gian; kỳ 261 đã tham gia xây dựng giả thuyết ban đầu theo yêu cầu nên kết quả của kỳ này là **kiểm chứng hồi cứu, không phải holdout độc lập**.

Metric là sai số tuyệt đối giữa công thức không làm tròn và giá trị Excel đã hiển thị, theo từng trường giờ. Dung sai 0,01 và 0,02 giờ được đánh giá; các ô lưu 2 chữ số có thể tạo tối đa khoảng 0,005 giờ chênh lệch khi rule đúng. “Match rate” bên dưới dùng ngưỡng 0,01 (và trong ngoặc 0,02).

## Kết quả thành phần

| Thành phần / trường | 251 | 252 | 261 | Nhận định |
|---|---|---|---|---|
| LT lớp đông, n | 255 | 212 | 314 | Match 100% ở 0,01/0,02; MAE 0,00142/0,00175/0,00142; RMSE 0,00227/0,00253/0,00227; max 0,005 |
| LT năng suất | 255 | 212 | 314 | Match 100%; kỳ 251/252/261 lần lượt sai số gần 0/0/0 |
| LT cơ bản | 255 | 212 | 314 | T×K khớp khi dùng K quan sát 1/1,5; chưa xác nhận nguồn chọn K kỳ 251 |
| BT cơ bản | 10 | 13 | 18 | Khớp 100% |
| BT lớp đông | 10 | 13 | 18 | Match 100% ở 0,01; max error lần lượt 0,00375/0,004375/0 |
| BT năng suất | 10 | 13 | 18 | Match 100% |
| TN cơ bản/lớp đông/năng suất | 225 | 160 | 221 | Tất cả match 100% ở 0,01; MAE ≤0,00045; max 0,005 |
| BTL cơ bản | 299 | 216 | 348 | Match 100%; sai số chỉ làm tròn (max 0,005) |
| BTL lớp đông | 299 | 216 | 348 | 251: 178/299 (59,5%) ở cả 0,01/0,02; MAE 0,9134, RMSE 1,9372, max 9,25. 252/261: 100% |
| BTL năng suất | 299 | 216 | 348 | Match 100% ở cả ba kỳ |
| ĐA cơ bản | 315 | 146 | 358 | Match 100% ở cả ba kỳ |
| ĐA lớp đông | 315 | 146 | 358 | 251: 309/315 (98,1%), MAE 0,0305, RMSE 0,2662, max 3. 252: 140/146 (95,9%), MAE 0,0390, RMSE 0,2092, max 1,5. 261: 358/358 |
| ĐA năng suất | 315 | 146 | 358 | Match 100% ở cả ba kỳ |

BT mẫu thấp hơn các nhóm khác, vì vậy match 100% không chứng minh quy tắc bao phủ đầy đủ mọi sĩ số. Hướng dẫn/luận văn kiểm tra bằng rate theo học phần và không gộp vào các metric LT/BT/TN.

## Kiểm tra tổng giờ so với tổng các thành phần

Đối chiếu tổng các giá trị cơ bản/lớp đông/năng suất đã ghi với cột tổng:

| Kỳ | Dòng | Khớp ≤0,01 | Khớp ≤0,02 | MAE | RMSE | Sai số max |
|---|---:|---:|---:|---:|---:|---:|
| 251 | 1.100 | 1.021 (92,8%) | 1.031 (93,7%) | 0,2581 | 1,8242 | 37 |
| 252 | 651 | 634 (97,4%) | 634 (97,4%) | 0,1682 | 1,2914 | 19 |
| 261 | 1.166 | 1.159 (99,4%) | 1.159 (99,4%) | 0,0442 | 0,6628 | 14 |

Các sai lệch không phân bố như nhiễu làm tròn: kỳ 251 có trường hợp tổng bỏ giờ năng suất; kỳ 252 và 261 có trường hợp giờ năng suất ĐA được cộng thêm lần nữa. Cần kiểm tra lịch sử chỉnh tay/công thức bảng trước khi dùng cột tổng để hiệu chỉnh engine.

## Quy tắc làm tròn

So sánh với từng cột thành phần cho thấy đa số công thức tạo giá trị có thể làm tròn thông thường đến hai số thập phân (max 0,005). Không có căn cứ để kết luận Excel làm tròn từng thành phần trước khi cộng hay cộng chính xác rồi làm tròn: cột tổng có các bất nhất không thể giải thích bằng làm tròn. Hệ thống mới nên lưu giá trị raw, áp dụng một quy tắc hiển thị/rounding rõ ràng, và chỉ bắt chước quy tắc tổng thức khi xác minh được bằng văn bản hoặc bản tính gốc.

## Kiểm tra dữ liệu đầu vào và các ca yêu cầu

- Không có N thiếu hoặc N=0 trong các dòng dùng phân tích; không thể suy từ mẫu này rằng N=0 là đầu vào hợp lệ.
- N thập phân: 129 dòng kỳ 251, 0 kỳ 252, 109 kỳ 261; phần lớn gắn với hướng dẫn/phân chia người học. Không ép thành số nguyên.
- Đã kiểm tra công thức theo N thực có trong dữ liệu. Các mẫu này không đảm bảo phủ đủ mọi điểm biên 0/39/40/41/119/120/121, v.v.; điểm biên nêu trong yêu cầu là tập kiểm thử cho giai đoạn triển khai, không phải bằng chứng thực nghiệm hiện tại.
- Thiếu ngôn ngữ/chương trình kỳ 251 ngăn xác minh hệ số LT theo hai thuộc tính đó.
- Không đủ khóa phân bổ/giảng viên chuẩn hóa để kết luận mọi dòng là một giảng viên hay nhận diện chắc chắn tỷ lệ đồng giảng cho các thành phần thông thường. Tránh diễn giải row count như số lớp duy nhất.
- Không so sánh thêm các cách làm tròn từng block vì workbook không chứa công thức Excel gốc của KPI để phân biệt trình tự tính.

## Khả năng áp dụng ngoài Kỹ thuật Máy tính

Phân tích đã chạy trên các sheet bộ môn có sẵn trong từng workbook, không chỉ sheet Kỹ thuật Máy tính. Quy tắc LT/BT/TN khớp rộng trên các bộ môn quan sát được; điều này tăng khả năng áp dụng chung nhưng không chứng minh quy chế giống nhau ở mọi khoa/chương trình. Khác biệt BTL/ĐA giữa kỳ và các ngoại lệ hướng dẫn là lý do cần lưu `semester`, bộ môn, mã môn, ngôn ngữ/chương trình và version rule.

## Giới hạn tái lập

Các workbook lưu ngoài repository tại `C:\Users\admin\Downloads\...`; không sao chép dữ liệu gốc vào repo. Kết quả nêu trên được tạo từ đọc workbook theo sheet/cột/row provenance, nhưng file báo cáo này không kèm bản trích xuất cá nhân vì dữ liệu có danh tính cán bộ. Để tái lập chính thức, cần chạy pipeline nội bộ có masking MSCB và lưu manifest gồm checksum file, thư viện/parser version, sheet/range map và log ngoại lệ.
