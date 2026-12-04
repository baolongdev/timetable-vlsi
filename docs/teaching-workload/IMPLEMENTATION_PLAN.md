# Kế hoạch tích hợp Teaching Workload Calculator

## Phạm vi hiện tại

Tài liệu này là kế hoạch, chưa thay đổi source code nghiệp vụ. Chỉ triển khai sau khi công thức, kỳ hiệu lực, cách chia khối lượng và xử lý ngoại lệ được người phụ trách xác nhận.

## Hiện trạng repository

- `types/section.ts` / `types/import.ts`: nhóm lịch hiện lưu mã môn, tên môn, nhóm, thứ, tiết bắt đầu/kết thúc, sức chứa, phòng, tuần, ngôn ngữ và sheet/bộ môn. Không có sĩ số đăng ký thực tế, loại thành phần LT/BT/TN/BTL/ĐA, số tiết workload, kỳ học hay program type.
- `types/import.ts`: `Assignment` hiện có trường giảng viên; section key là `code-group`, phù hợp thao tác lịch nhưng không đủ làm khóa workload nếu một môn/nhóm có nhiều dòng thành phần hoặc nhiều người nhận phần việc.
- `types/department.ts` và `lib/department-store.ts`: department lưu dữ liệu import và assignment, đồng bộ localStorage/MongoDB. Hiện không có rule version, workload record hay trạng thái KPI.
- `lib/parse-assignment-xlsx.ts` và `lib/import/column-map.ts`: importer lịch map sĩ số từ cột “Sĩ số/SL/Số lượng”, nhưng `capacity` hiện dùng cho sức chứa/hiển thị lịch, có thể khác số sinh viên đăng ký KLGD. Không được dùng mặc định làm N của KPI nếu nguồn không khẳng định hai giá trị giống nhau.
- `components/timetable/timetable-dialog.tsx` là điểm UI chỉnh giảng viên; `components/timetable/timetable-view.tsx` đọc/chỉnh lịch; `app/api/data/departments/[id]/assign/route.ts` ghi assignment. Cần thêm luồng workload tách biệt hoặc mở rộng có kiểm soát, không nhồi kết quả KPI vào mô hình lớp thời khóa biểu.
- Chưa thấy mô hình học kỳ trong department record; URL hiện là bộ môn/khoa. Học kỳ và năm học cần được định danh ở lớp dữ liệu/application.

## Giai đoạn triển khai sau phê duyệt

### 1. Chốt nghiệp vụ và nguồn chuẩn

- Chủ sở hữu quy chế ký duyệt bảng rule theo kỳ, bộ môn, mã loại thành phần, chương trình, ngôn ngữ, mã học phần đặc thù.
- Chốt số tiết đầu vào, sĩ số đăng ký, định nghĩa share, cách đồng giảng, vai trò hướng dẫn/hội đồng, tổng giờ và rounding.
- Gắn nguồn văn bản/điều khoản, ngày hiệu lực, người duyệt cho mỗi version.

### 2. Mô hình dữ liệu và importer

- Tạo bảng/collection version rule bất biến và record assignment workload riêng với timetable section.
- Nhập workbook KLGD qua importer versioned, lưu `source_file/sheet/row`, mã giảng viên, semester, loại thành phần, N, periods, ngôn ngữ/chương trình, component hours và total reported.
- Giữ sĩ số/giờ thập phân; giữ raw inputs và ghi nhận missing/unknown.
- Tạo khóa record ổn định dựa trên kỳ + nguồn + sheet + row/component + lecturer/role; không dựa riêng vào `code-group`.
- Không tự ghép `capacity` với sĩ số đăng ký nếu người dùng chưa chọn/đối chiếu nguồn.

### 3. Engine và giải thích

- Viết rule evaluator thuần, nhận rule version rõ; rule config lưu trong DB/JSON versioned chứ không hardcode trong UI.
- Trả raw và rounded KPI, thành phần giờ, số tiết, conversion ratio, rule provenance, warnings, status.
- Rule thiếu hoặc không được phê duyệt trả `needs_input`/`unsupported`; không mặc định zero.
- Recalculate khi input, phân công share, học kỳ hoặc rule version đổi; lưu snapshot để so sánh dự kiến và chính thức.

### 4. API và UI

- API đọc rule theo học kỳ và tính workload theo assignment; xác thực input/ownership, audit mọi override.
- Bảng workload nên hiển thị mã môn, nhóm/thành phần, sĩ số, loại, số tiết, giảng viên, KPI dự kiến và trạng thái.
- Dialog chi tiết hiển thị G_CB, G_LD, G_NS, tổng raw/rounded, conversion ratio, công thức, source/version, cảnh báo.
- Bổ sung tổng hợp mỗi giảng viên theo học kỳ/năm học và phân biệt “dự kiến” với “đã xác nhận”.
- Tính lại ngay khi thay đổi sĩ số, số tiết, loại, ngôn ngữ/chương trình, phân công, share hoặc version rule.

### 5. Kiểm thử và rollout

- Sau khi xác nhận rule, viết unit test cho công thức và toàn bộ điểm biên nêu trong yêu cầu; kiểm thử nhiều thành phần, nhiều giảng viên, share đã chia/chưa chia, N thập phân, missing, rounding và version.
- Dùng tập lịch sử đã mask danh tính làm regression; lưu ngoại lệ được duyệt. Kỳ 261 không gọi là holdout nếu đã dùng để suy luận.
- Chạy chế độ shadow (chỉ hiển thị cho quản trị) và so với kết quả chính thức ít nhất một kỳ trước khi bật rộng.
- Bật KPI dự kiến trước; KPI chính thức chỉ sau xác nhận và có audit trail.

## Rủi ro nghiệp vụ cần chặn

- Dùng `capacity` phòng/lớp thay cho sĩ số đăng ký.
- Dùng group prefix để suy tiếng Anh hoặc hệ số 1,5.
- Áp một rule BTL/ĐA/hướng dẫn cho mọi kỳ.
- Nhân share hai lần khi số tiết đã là phần được chia.
- Cộng lặp productivity hoặc bỏ productivity khi tạo tổng.
- Ghi kết quả ước lượng thành KPI chính thức mà không đánh dấu provenance/trạng thái.

## Tiêu chí sẵn sàng bắt đầu coding

1. Báo cáo ngoại lệ được xác nhận hoặc các ngoại lệ đã có trạng thái xử lý rõ.
2. Có rule version được phê duyệt theo học kỳ và định nghĩa input chính thức.
3. Có quyết định rõ `capacity` khác hay bằng sĩ số dùng tính KLGD.
4. Có mẫu workbook/import cho các loại hướng dẫn, council và phân chia nhiều người.
5. Có người nghiệp vụ nhận nghiệm thu output chi tiết và rounding.
