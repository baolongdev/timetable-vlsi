# Gợi ý tự động cho Loại GD và CTĐT

## Trạng thái

Đây là quyết định triển khai, không phải quy chế. Các giá trị dưới đây chỉ là **gợi ý**: luôn được đánh dấu `*` trên giao diện, và lựa chọn tay ở cột Loại GD / CTĐT trong trang Môn học luôn ghi đè gợi ý. Cần người phụ trách KLGD xác nhận trước khi dùng KPI làm số chính thức.

Mã nguồn: `suggestComponentType()` và `suggestProgramType()` trong `lib/teaching-workload.ts`; kiểm thử trong `lib/teaching-workload.test.ts`.

## Vì sao cần gợi ý

Một nhóm lớp chỉ tính được KPI khi đã biết:

- **Loại GD** (LT / BT / TN / BTL / ĐA): mỗi loại dùng một công thức riêng, xem [RULE_SPECIFICATION.md](RULE_SPECIFICATION.md).
- **CTĐT** (ĐH / SĐH): chỉ cần cho **LT tiếng Việt**, vì nó quyết định hệ số K (ĐH → 1, SĐH → 1,5). Lớp tiếng Anh (TA) luôn có K = 1,5 nên không dùng CTĐT.

File import không có hai trường này. Nếu bắt nhập tay toàn bộ, gần như mọi giảng viên sẽ hiện "Chưa đủ dữ liệu". Dữ liệu BK 262 hiện có 77 nhóm LT tiếng Việt, và chỉ 8 nhóm đã được chọn CTĐT.

## Loại GD — suy từ tên môn

| Tên môn chứa | Gợi ý |
|---|---|
| `(TN)`, `(Th)`, "thí nghiệm", "thực hành" | TN |
| "bài tập lớn" | BTL |
| "đồ án" | ĐA |
| còn lại | LT |

**Không** suy từ mã nhóm. Ở BK, tiền tố nhóm là **hệ đào tạo**, không phải loại giảng dạy:

| Tiền tố | Nghĩa |
|---|---|
| `L` | lớp chương trình thường |
| `CC` | chất lượng cao |
| `TN` | kỹ sư tài năng |
| `CH` | cao học |
| `A`, `IM` | chương trình khác (chưa xác minh) |

Bản trước đây suy `L…`/`TN…` → thí nghiệm. Kết quả là phần lớn lớp lý thuyết (vd. CO1023 Hệ thống số nhóm L01, 120 SV) bị tính bằng công thức TN (T/2 thay cho T × K). [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) cũng liệt kê việc này vào mục rủi ro cần chặn.

## CTĐT — suy từ mã môn

Chỉ áp dụng khi nhóm là LT tiếng Việt **và** chưa chọn CTĐT:

1. Khối 4 chữ số của mã môn bắt đầu từ 5 trở lên (CO5xxx, CO6xxx, CO7xxx…) → **SĐH**. Theo cách đánh mã của BK, 1xxx–4xxx là học phần đại học.
2. Còn lại (kể cả mã không đọc được) → **ĐH**.

Với dữ liệu hiện tại, quy tắc cho ra 8 nhóm SĐH, đều là `CO5xxx/CH01`.

**Cố ý không dùng mã nhóm**, kể cả `CH`. [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) cấm suy hệ số 1,5 từ group prefix. Hiện mọi nhóm `CH` đều mang mã môn 5xxx, nên bỏ dấu hiệu này không làm thay đổi kết quả.

### Giới hạn đã biết

- Nhóm `CC`/`TN` vẫn là **ĐH**. Hệ số 1,5 của các lớp này (nếu có) đến từ ngôn ngữ TA ở cột NN, không đến từ tiền tố nhóm.
- Học viên SĐH học ghép vào lớp mã ĐH sẽ bị gợi ý ĐH. Trường hợp này cần chọn tay.
- Dữ liệu lịch sử có lớp tiếng Việt thuộc SĐH mang hệ số 1,5 ([FORMULA_ANALYSIS.md](FORMULA_ANALYSIS.md)). Quy tắc mã môn ≥ 5xxx khớp với nhận xét này, nhưng chưa được đối chiếu từng dòng với workbook 261.

## Hiển thị

- Trang **Môn học** → dialog nhóm lớp: ô Loại GD / CTĐT chưa chọn sẽ hiện "Gợi ý …". KPI có dấu `*`, tooltip nói rõ giá trị nào là gợi ý. Có thể ẩn hai cột này bằng nút "Ẩn Loại GD, CTĐT" (mỗi trình duyệt nhớ lựa chọn riêng).
- Trang **Giảng viên**: tooltip KPI cho biết bao nhiêu nhóm đang dùng giá trị gợi ý.
- Khi chọn tay rồi đặt lại về "Gợi ý …", nhóm quay về dùng gợi ý.

## Khi cần đổi quy tắc

Sửa hai hàm trên và cập nhật bảng trong tài liệu này. Thêm test vào `lib/teaching-workload.test.ts` cho trường hợp mới. Không ghi giá trị gợi ý xuống `assignments`: dữ liệu lưu trên server chỉ chứa lựa chọn tay, để sau này đổi quy tắc không phải migrate.
